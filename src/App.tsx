import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  CalendarClock,
  CalendarPlus,
  DatabaseBackup,
  FolderPlus,
  Home,
  Layers,
  LayoutGrid,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  BUILTIN_CATEGORIES,
  buildCategoryMap,
  getCategoryMeta,
  type CategoryId,
  type CategoryMeta,
  type QuickTemplate,
  type ReminderItem,
} from './types/item';
import { buildStarterDemoItems } from './data/templates';
import {
  advanceBillingDate,
  calcMonthlyCost,
  getDaysRemaining,
  getTodayString,
  summarizeItems,
} from './utils/dateCalc';
import { buildIcsForItem, downloadIcsFile } from './utils/icsExport';
import {
  THEME_PRESET_MAP,
  applyThemeToDocument,
  getReadableOnColor,
  type ThemePreference,
} from './data/themes';
import {
  loadCustomCategories,
  loadCustomTemplates,
  loadStoredItems,
  loadThemePreference,
  mergeById,
  mergeImportedItems,
  saveCustomCategories,
  saveCustomTemplates,
  saveStoredItems,
  saveThemePreference,
} from './utils/storage';
import { AppleCategoryBadge } from './components/CategoryIcon';
import { ItemCard } from './components/ItemCard';
import { AddEditModal } from './components/AddEditModal';
import { AppearanceModal } from './components/AppearanceModal';
import { CalendarModal } from './components/CalendarModal';
import { BackupModal } from './components/BackupModal';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { Button } from './components/ui/button';
import { TooltipProvider } from './components/ui/tooltip';

const InsightsPanel = lazy(() =>
  import('./components/InsightsPanel').then((mod) => ({ default: mod.InsightsPanel })),
);

type FilterTab = 'all' | 'urgent' | 'autorenew' | 'archived' | CategoryId;
type SortKey = 'expiry' | 'price' | 'manual' | 'updated';
type MainView = 'list' | 'insights';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const APPLE_SPRING = { type: 'spring' as const, stiffness: 460, damping: 34, mass: 0.8 };

function formatCalmDateHeader(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '今天';
  const [y, m, d] = parts;
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const wd = weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
  return `${m} 月 ${d} 日 · ${wd}`;
}

function useTodayString(): string {
  const [todayStr, setTodayStr] = useState(() => getTodayString());

  useEffect(() => {
    const refresh = () => {
      const latest = getTodayString();
      setTodayStr((prev) => (prev === latest ? prev : latest));
    };
    const timer = window.setInterval(refresh, 10 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return todayStr;
}

export default function App() {
  const todayStr = useTodayString();
  const desktopSearchRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<ReminderItem[]>([]);
  const [customCategories, setCustomCategories] = useState<CategoryMeta[]>(() =>
    loadCustomCategories(),
  );
  const [customTemplates, setCustomTemplates] = useState<QuickTemplate[]>(() =>
    loadCustomTemplates(),
  );
  const [hydrated, setHydrated] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>(() => loadThemePreference());
  const activeThemeMeta = THEME_PRESET_MAP[themePref.preset] ?? THEME_PRESET_MAP['apple-frost'];
  const themeMode = activeThemeMeta.mode;
  const activeAccent = themePref.customAccent ?? activeThemeMeta.defaultAccent;

  const [activeView, setActiveView] = useState<MainView>('list');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('expiry');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReminderItem | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const allCategories = useMemo(
    () => [...BUILTIN_CATEGORIES, ...customCategories],
    [customCategories],
  );
  const categoryMap = useMemo(() => buildCategoryMap(allCategories), [allCategories]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Sync theme preset & custom accent
  useEffect(() => {
    applyThemeToDocument(themePref);
    saveThemePreference(themePref);
  }, [themePref]);

  // Capture PWA install prompt
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  // Desktop keyboard shortcuts: '/' focuses search, 'n' opens quick add
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (
        isTyping ||
        addModalOpen ||
        calendarModalOpen ||
        backupModalOpen ||
        categoryModalOpen ||
        appearanceModalOpen
      ) {
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        setActiveView('list');
        desktopSearchRef.current?.focus();
      } else if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setEditingItem(null);
        setAddModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addModalOpen, calendarModalOpen, backupModalOpen, categoryModalOpen, appearanceModalOpen]);

  // Load items
  useEffect(() => {
    let mounted = true;
    loadStoredItems().then(({ items: stored, initialized }) => {
      if (!mounted) return;
      if (!initialized && stored.length === 0) {
        const starter = buildStarterDemoItems(todayStr);
        setItems(starter);
        void saveStoredItems(starter);
      } else {
        setItems(stored);
      }
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, [todayStr]);

  const persistItems = (updater: (prev: ReminderItem[]) => ReminderItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      void saveStoredItems(next);
      return next;
    });
  };

  const persistCustomCategories = (updater: (prev: CategoryMeta[]) => CategoryMeta[]) => {
    setCustomCategories((prev) => {
      const next = updater(prev);
      saveCustomCategories(next);
      return next;
    });
  };

  const persistCustomTemplates = (updater: (prev: QuickTemplate[]) => QuickTemplate[]) => {
    setCustomTemplates((prev) => {
      const next = updater(prev);
      saveCustomTemplates(next);
      return next;
    });
  };

  const summary = useMemo(() => summarizeItems(items, todayStr), [items, todayStr]);
  const demoCount = useMemo(() => items.filter((i) => i.isDemo).length, [items]);

  const allActiveTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (item.status !== 'active' || !item.tags) continue;
      for (const tag of item.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (activeFilter === 'archived') {
        if (item.status !== 'archived') return false;
      } else {
        if (item.status !== 'active') return false;
        if (activeFilter === 'urgent') {
          if (getDaysRemaining(item.expiryDate, todayStr) > 7) return false;
        } else if (activeFilter === 'autorenew') {
          if (!item.autoRenew) return false;
        } else if (activeFilter !== 'all') {
          if (item.category !== activeFilter) return false;
        }
      }

      if (activeTag && !(item.tags ?? []).includes(activeTag)) {
        return false;
      }

      if (q) {
        const catLabel = getCategoryMeta(item.category, categoryMap).label;
        const hay = `${item.name} ${item.notes ?? ''} ${catLabel} ${(item.tags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'manual') {
        const oa = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
        const ob = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        return a.expiryDate.localeCompare(b.expiryDate);
      }
      if (sortBy === 'price') {
        const ca = calcMonthlyCost(a.price, a.cycle ?? 'monthly', a.customCycleDays, a.currency ?? 'CNY');
        const cb = calcMonthlyCost(b.price, b.cycle ?? 'monthly', b.customCycleDays, b.currency ?? 'CNY');
        return cb - ca;
      }
      if (sortBy === 'updated') {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      return a.expiryDate.localeCompare(b.expiryDate);
    });
  }, [items, activeFilter, activeTag, searchQuery, sortBy, todayStr, categoryMap]);

  const defaultModalCategory: CategoryId =
    activeFilter !== 'all' &&
    activeFilter !== 'urgent' &&
    activeFilter !== 'autorenew' &&
    activeFilter !== 'archived'
      ? activeFilter
      : 'subscription';

  const handleSaveItem = (saved: ReminderItem) => {
    const wasEditing = Boolean(editingItem);
    persistItems((prev) => {
      const exists = prev.some((i) => i.id === saved.id);
      if (exists) return prev.map((i) => (i.id === saved.id ? saved : i));
      return [saved, ...prev];
    });
    toast.success(wasEditing ? `已更新「${saved.name}」` : `已记录「${saved.name}」`);
    setEditingItem(null);
  };

  const handleAddCategory = (cat: CategoryMeta) => {
    persistCustomCategories((prev) => [...prev, cat]);
    toast.success(`已新增自定义分类「${cat.label}」`);
  };

  const handleDeleteCategory = (id: string) => {
    const target = customCategories.find((c) => c.id === id);
    persistCustomCategories((prev) => prev.filter((c) => c.id !== id));
    if (activeFilter === id) setActiveFilter('all');
    if (target) {
      toast(`已移除分类「${target.label}」`, {
        action: {
          label: '撤销',
          onClick: () => persistCustomCategories((prev) => [...prev, target]),
        },
      });
    }
  };

  const handleSaveCustomTemplate = (tpl: QuickTemplate) => {
    persistCustomTemplates((prev) => [tpl, ...prev]);
    toast.success(`已存为我的模板「${tpl.name}」`);
  };

  const handleDeleteCustomTemplate = (id: string) => {
    const target = customTemplates.find((t) => t.id === id);
    persistCustomTemplates((prev) => prev.filter((t) => t.id !== id));
    if (target) {
      toast(`已删除模板「${target.name}」`, {
        action: {
          label: '撤销',
          onClick: () => persistCustomTemplates((prev) => [target, ...prev]),
        },
      });
    }
  };

  const handleExportSingleIcs = async (item: ReminderItem) => {
    const ics = buildIcsForItem(item, new Date(), categoryMap);
    const safeSlug = item.name.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24) || 'reminder';
    const res = await downloadIcsFile(ics, `keepfresh-${safeSlug}.ics`);
    if (res.delivered) {
      toast.success(`已导出「${item.name}」日历文件`, {
        description: '点开导出的 .ics 即可写入系统原生闹钟提醒',
      });
    }
  };

  const handleRenewItem = (item: ReminderItem) => {
    const previousDate = item.expiryDate;
    const nextDate = advanceBillingDate(
      item.expiryDate,
      item.cycle ?? 'monthly',
      item.customCycleDays,
    );
    persistItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, expiryDate: nextDate, updatedAt: new Date().toISOString(), isDemo: false }
          : i,
      ),
    );
    toast.success(`已顺延「${item.name}」至 ${nextDate}`, {
      action: {
        label: '撤销',
        onClick: () => {
          persistItems((prev) =>
            prev.map((i) =>
              i.id === item.id
                ? { ...i, expiryDate: previousDate, updatedAt: new Date().toISOString() }
                : i,
            ),
          );
          toast(`已恢复原到期日 ${previousDate}`);
        },
      },
    });
  };

  const handleToggleArchive = (item: ReminderItem) => {
    const prevStatus = item.status;
    const nextStatus = prevStatus === 'active' ? 'archived' : 'active';
    persistItems((prev) =>
      prev.map((i) =>
        i.id === item.id ? { ...i, status: nextStatus, updatedAt: new Date().toISOString() } : i,
      ),
    );
    toast.success(
      nextStatus === 'archived' ? `已归档「${item.name}」` : `已恢复跟踪「${item.name}」`,
      {
        action: {
          label: '撤销',
          onClick: () => {
            persistItems((prev) =>
              prev.map((i) =>
                i.id === item.id
                  ? { ...i, status: prevStatus, updatedAt: new Date().toISOString() }
                  : i,
              ),
            );
          },
        },
      },
    );
  };

  const handleDeleteItem = (item: ReminderItem) => {
    persistItems((prev) => prev.filter((i) => i.id !== item.id));
    toast(`已删除「${item.name}」`, {
      action: {
        label: '撤销',
        onClick: () => {
          persistItems((prev) => [item, ...prev]);
          toast.success(`已恢复「${item.name}」`);
        },
      },
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = filteredItems.findIndex((i) => i.id === active.id);
    const newIndex = filteredItems.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reorderedVisible = arrayMove(filteredItems, oldIndex, newIndex);
    const orderMap = new Map<string, number>();
    reorderedVisible.forEach((item, idx) => orderMap.set(item.id, idx));

    persistItems((prev) =>
      prev.map((item) =>
        orderMap.has(item.id) ? { ...item, sortOrder: orderMap.get(item.id) } : item,
      ),
    );
  };

  const handleClearDemo = () => {
    const removed = items.filter((i) => i.isDemo);
    persistItems((prev) => prev.filter((i) => !i.isDemo));
    toast('已清空演示数据', {
      action: {
        label: '撤销',
        onClick: () => persistItems((prev) => mergeImportedItems(prev, removed)),
      },
    });
  };

  const handleRestoreDemo = () => {
    persistItems((prev) => mergeImportedItems(prev, buildStarterDemoItems(todayStr)));
    toast.success('已载入可用示例，保留已编辑的提醒');
  };

  const handleImportBackup = (
    payload: {
      items: ReminderItem[];
      customCategories: CategoryMeta[];
      customTemplates: QuickTemplate[];
    },
    mode: 'merge' | 'replace',
  ) => {
    persistItems((prev) =>
      mode === 'merge' ? mergeImportedItems(prev, payload.items) : payload.items,
    );
    if (payload.customCategories.length > 0 || mode === 'replace') {
      persistCustomCategories((prev) =>
        mode === 'merge'
          ? mergeById(prev, payload.customCategories)
          : payload.customCategories,
      );
    }
    if (payload.customTemplates.length > 0 || mode === 'replace') {
      persistCustomTemplates((prev) =>
        mode === 'merge'
          ? mergeById(prev, payload.customTemplates)
          : payload.customTemplates,
      );
    }
    toast.success(
      mode === 'merge'
        ? `已安全合并 ${payload.items.length} 条记录`
        : `已覆盖恢复 ${payload.items.length} 条记录`,
    );
  };

  const handleTriggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      toast.success('应用已开始安装到桌面');
      setInstallPrompt(null);
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setAddModalOpen(true);
  };

  const selectFilterAndShowList = (nextFilter: FilterTab) => {
    setActiveFilter(nextFilter);
    setActiveView('list');
  };

  const currentHeading =
    activeFilter === 'all'
      ? '全部有效提醒'
      : activeFilter === 'urgent'
        ? '7 天内临期与已过期'
        : activeFilter === 'autorenew'
          ? '自动扣费重点关注'
          : activeFilter === 'archived'
            ? '已归档记录'
            : getCategoryMeta(activeFilter, categoryMap).label;

  const isManualDrag = sortBy === 'manual' && !searchQuery.trim() && !activeTag;

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <div className="min-h-screen flex flex-col md:flex-row app-ambient-backdrop">
          {/* macOS Sequoia Ice-Mist Vibrancy Sidebar */}
          <aside
            className="hidden md:flex md:w-[272px] shrink-0 flex-col border-r sticky top-0 h-screen z-10 apple-vibrancy"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {/* Brand */}
            <div className="px-5 pt-6 pb-4 flex items-center gap-3">
              <KeepFreshBrandMark accent={activeAccent} size="md" />
              <div className="min-w-0">
                <h1
                  className="text-[16px] font-semibold tracking-[-0.02em] leading-tight"
                  style={{ color: 'var(--ink-1)' }}
                >
                  保鲜防忘
                </h1>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-3)' }}>
                  KeepFresh · 智能生活提醒
                </p>
              </div>
            </div>

            {/* Apple Primary Pill CTA */}
            <div className="px-4 pb-5">
              <Button
                variant="primary"
                size="md"
                onClick={openAddModal}
                className="w-full justify-between px-4 h-10"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <Plus className="w-4 h-4" strokeWidth={2.2} />
                  记一条提醒
                </span>
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded-md"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--cta-ink) 16%, transparent)',
                    color: 'var(--cta-ink)',
                  }}
                >
                  N
                </span>
              </Button>
            </div>

            {/* Sidebar Navigation */}
            <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto" aria-label="主导航">
              <SidebarNavItem
                active={activeView === 'list' && activeFilter === 'all'}
                icon={
                  <span className="w-6 h-6 rounded-full inline-flex items-center justify-center text-white bg-[#1D1D1F] dark:bg-[#636366]">
                    <Layers className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                }
                label="全部提醒"
                count={summary.activeCount}
                onClick={() => selectFilterAndShowList('all')}
              />
              <SidebarNavItem
                active={activeView === 'list' && activeFilter === 'urgent'}
                icon={
                  <span className="w-6 h-6 rounded-full inline-flex items-center justify-center text-white bg-[#FF3B30]">
                    <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                }
                label="7 天内临期"
                count={summary.dueWithin7DaysCount}
                highlight={summary.dueWithin7DaysCount > 0}
                onClick={() => selectFilterAndShowList('urgent')}
              />
              <SidebarNavItem
                active={activeView === 'insights'}
                icon={
                  <span
                    className="w-6 h-6 rounded-full inline-flex items-center justify-center"
                    style={{ backgroundColor: 'var(--brand)', color: 'var(--cta-ink)' }}
                  >
                    <BarChart3 className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                }
                label="到期与花销洞察"
                onClick={() => setActiveView('insights')}
              />

              {/* Dynamic Categories Header + Customize Trigger */}
              <div className="pt-5 pb-1.5 px-2.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--ink-3)' }}>
                  我的分类（{allCategories.length}）
                </span>
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(true)}
                  aria-label="自定义分类管理"
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium px-2 py-0.5 rounded-full cursor-pointer transition-colors hover:bg-[var(--bg-tint)]"
                  style={{ color: 'var(--brand-ink)' }}
                >
                  <Plus className="w-3 h-3" strokeWidth={2.2} />
                  自定义
                </button>
              </div>

              {allCategories.map((cat) => (
                <SidebarNavItem
                  key={cat.id}
                  active={activeView === 'list' && activeFilter === cat.id}
                  icon={<AppleCategoryBadge icon={cat.icon} color={cat.color} size="xs" />}
                  label={cat.label}
                  count={summary.countsByCategory[cat.id] ?? 0}
                  onClick={() => selectFilterAndShowList(cat.id)}
                />
              ))}

              <div className="pt-3">
                <SidebarNavItem
                  active={activeView === 'list' && activeFilter === 'archived'}
                  icon={
                    <span className="w-6 h-6 rounded-full inline-flex items-center justify-center text-white bg-[#8E8E93]">
                      <Archive className="w-3.5 h-3.5" strokeWidth={2} />
                    </span>
                  }
                  label="已完成 / 已归档"
                  count={summary.archivedCount}
                  onClick={() => selectFilterAndShowList('archived')}
                />
              </div>
            </nav>

            {/* Bottom Utility Dock */}
            <div
              className="p-3.5 border-t space-y-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Button
                variant="soft"
                size="sm"
                onClick={() => setCalendarModalOpen(true)}
                className="w-full justify-start px-3.5 h-9"
              >
                <CalendarPlus className="w-4 h-4" strokeWidth={1.75} />
                导出到系统日历 (.ics)
              </Button>

              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setBackupModalOpen(true)}
                  className="h-9"
                >
                  <DatabaseBackup className="w-3.5 h-3.5" strokeWidth={1.75} />
                  备份设置
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setAppearanceModalOpen(true)}
                  className="h-9"
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{
                      backgroundColor: activeAccent,
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 0 0 1px rgba(0,0,0,0.1)',
                    }}
                  />
                  画风主题
                </Button>
              </div>
            </div>
          </aside>

          {/* Mobile Translucent Apple Top Bar */}
          <header
            className="md:hidden sticky top-0 z-30 border-b px-4 pb-3 safe-top flex items-center justify-between gap-2 apple-vibrancy"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <KeepFreshBrandMark accent={activeAccent} size="sm" />
              <div className="min-w-0">
                <div
                  className="text-[15px] font-semibold tracking-[-0.02em] leading-tight"
                  style={{ color: 'var(--ink-1)' }}
                >
                  保鲜防忘
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-3)' }}>
                  {activeThemeMeta.name} · 离线单机
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant={mobileSearchOpen ? 'soft' : 'secondary'}
                size="icon"
                aria-label="搜索记录"
                onClick={() => setMobileSearchOpen((v) => !v)}
              >
                <Search className="w-4 h-4" strokeWidth={1.8} />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="自定义分类"
                onClick={() => setCategoryModalOpen(true)}
              >
                <FolderPlus className="w-4 h-4" strokeWidth={1.8} />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="切换画风与主题"
                onClick={() => setAppearanceModalOpen(true)}
                className="relative"
              >
                <Palette className="w-4 h-4" strokeWidth={1.8} />
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-1 ring-white/80"
                  style={{ backgroundColor: activeAccent }}
                />
              </Button>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="relative z-10 flex-1 min-w-0 pb-24 md:pb-12">
            <div className="max-w-[1120px] mx-auto px-4 md:px-8 pt-4 md:pt-7 space-y-5">
              {/* Mobile Search Drawer */}
              <AnimatePresence>
                {mobileSearchOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={APPLE_SPRING}
                    className="md:hidden relative"
                  >
                    <Search
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                      style={{ color: 'var(--ink-3)' }}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setActiveView('list');
                      }}
                      placeholder="搜名称、分类、#标签或备注"
                      className="apple-input w-full pl-10 pr-9 py-2.5 rounded-full text-sm"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="清空搜索"
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-10"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Calm Editorial Context Strip (Desktop) */}
              <div className="hidden md:flex items-center justify-between gap-4 -mb-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="text-[13px] font-semibold tracking-[-0.015em]"
                    style={{ color: 'var(--ink-1)' }}
                  >
                    今天 · {formatCalmDateHeader(todayStr)}
                  </span>
                  <span style={{ color: 'var(--border-strong)' }}>·</span>
                  <span className="text-[12px] truncate" style={{ color: 'var(--ink-3)' }}>
                    {summary.dueWithin7DaysCount > 0
                      ? `近 7 天有 ${summary.dueWithin7DaysCount} 项待关注，建议优先处理`
                      : '所有重要提醒均处于健康状态'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setAppearanceModalOpen(true)}
                  aria-label="打开画风与质感主题设置"
                  className="apple-card inline-flex items-center gap-2 pl-2.5 pr-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-[transform,box-shadow] duration-150 active:scale-[0.96] shrink-0"
                  style={{ color: 'var(--ink-2)' }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: activeAccent,
                      boxShadow: `0 0 0 2px color-mix(in srgb, ${activeAccent} 22%, transparent)`,
                    }}
                  />
                  <span>画风 · {activeThemeMeta.name}</span>
                  <Palette className="w-3.5 h-3.5 opacity-70" strokeWidth={1.8} />
                </button>
              </div>

              {/* Apple Reminders Style 4-Tile Smart Summary Grid */}
              <section
                aria-label="智能概览卡片"
                className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
              >
                <AppleSmartTile
                  icon={<CalendarClock className="w-4 h-4" strokeWidth={2} />}
                  iconBg="#FF3B30"
                  label="7 天内临期"
                  value={String(summary.dueWithin7DaysCount)}
                  sub={summary.overdueCount > 0 ? `含 ${summary.overdueCount} 项已过期` : '点击优先处理'}
                  active={activeView === 'list' && activeFilter === 'urgent'}
                  onClick={() =>
                    selectFilterAndShowList(activeFilter === 'urgent' ? 'all' : 'urgent')
                  }
                />

                <AppleSmartTile
                  icon={<Wallet className="w-4 h-4" strokeWidth={2} />}
                  iconBg={activeAccent}
                  label="月均周期花销"
                  value={`¥${summary.monthlySubscriptionSpend.toFixed(0)}`}
                  sub={
                    summary.hasForeignCurrency
                      ? `年约 ¥${summary.yearlySubscriptionSpend.toFixed(0)}（含外币参考）`
                      : `折合全年约 ¥${summary.yearlySubscriptionSpend.toFixed(0)}`
                  }
                  active={activeView === 'insights'}
                  onClick={() => setActiveView(activeView === 'insights' ? 'list' : 'insights')}
                />

                <AppleSmartTile
                  icon={<RefreshCw className="w-4 h-4" strokeWidth={2} />}
                  iconBg="#FF9500"
                  label="自动扣费"
                  value={String(summary.autoRenewActiveCount)}
                  sub={
                    summary.autoRenewSoonCount > 0
                      ? `${summary.autoRenewSoonCount} 项 7 天内扣费`
                      : '防忘退订重点监控'
                  }
                  active={activeView === 'list' && activeFilter === 'autorenew'}
                  onClick={() =>
                    selectFilterAndShowList(activeFilter === 'autorenew' ? 'all' : 'autorenew')
                  }
                />

                <AppleSmartTile
                  icon={<Layers className="w-4 h-4" strokeWidth={2} />}
                  iconBg="#34C759"
                  label="全部有效"
                  value={String(summary.activeCount)}
                  sub={`${allCategories.length} 个分类 · 已归档 ${summary.archivedCount}`}
                  active={false}
                  onClick={() => selectFilterAndShowList('all')}
                />
              </section>

              {/* Demo Strip */}
              {demoCount > 0 && (
                <div
                  className="apple-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  style={{ color: 'var(--ink-2)' }}
                >
                  <span className="truncate">
                    当前含 <strong className="font-semibold">{demoCount} 条示例</strong>
                    ，体验完可随时一键清空
                  </span>
                  <Button variant="ghost" size="xs" onClick={handleClearDemo} className="shrink-0">
                    清空示例
                  </Button>
                </div>
              )}

              {/* Mobile Horizontal Dynamic Category Pills + Add Category */}
              {activeView === 'list' && (
                <div className="md:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  <MobilePill
                    active={activeFilter === 'all'}
                    label={`全部 ${summary.activeCount}`}
                    onClick={() => setActiveFilter('all')}
                  />
                  {allCategories.map((cat) => (
                    <MobilePill
                      key={cat.id}
                      active={activeFilter === cat.id}
                      label={`${cat.shortLabel} ${summary.countsByCategory[cat.id] ?? 0}`}
                      onClick={() => setActiveFilter(cat.id)}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setCategoryModalOpen(true)}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer active:scale-[0.95] transition-transform"
                    style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-ink)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    分类
                  </button>
                </div>
              )}

              {/* Main Toolbar: Heading + Apple Spring Segmented Switcher + Search + Sort */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <h2
                      className="text-[18px] md:text-[20px] font-semibold tracking-[-0.025em] truncate"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {activeView === 'insights' ? '到期与花销洞察' : currentHeading}
                    </h2>
                    {activeView === 'list' && (
                      <span
                        className="text-xs tabular-nums shrink-0"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {filteredItems.length} 条
                      </span>
                    )}
                  </div>

                  {/* Apple Spring Segmented Control */}
                  <div className="apple-frost-pill inline-flex items-center p-[3px] rounded-full shrink-0">
                    {(
                      [
                        { id: 'list', label: '清单', icon: LayoutGrid },
                        { id: 'insights', label: '趋势', icon: BarChart3 },
                      ] as const
                    ).map((tab) => {
                      const active = activeView === tab.id;
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveView(tab.id)}
                          className="relative px-3 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                          style={{ color: active ? 'var(--ink-1)' : 'var(--ink-3)' }}
                        >
                          {active && (
                            <motion.span
                              layoutId="kf-apple-segmented"
                              transition={APPLE_SPRING}
                              className="absolute inset-0 rounded-full"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                boxShadow: 'var(--shadow-pill)',
                              }}
                            />
                          )}
                          <Icon className="w-3.5 h-3.5 relative z-10" strokeWidth={1.75} />
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeView === 'list' && (
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <div className="hidden md:block relative w-60">
                      <Search
                        className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                        style={{ color: 'var(--ink-3)' }}
                      />
                      <input
                        ref={desktopSearchRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索名称、#标签或备注"
                        className="apple-input w-full pl-9 pr-8 py-1.5 rounded-full text-xs"
                      />
                      {!searchQuery && (
                        <span className="kbd-cap absolute right-2 top-1/2 -translate-y-1/2 z-10 pointer-events-none">
                          /
                        </span>
                      )}
                    </div>

                    <span className="sm:hidden text-xs" style={{ color: 'var(--ink-3)' }}>
                      排序
                    </span>
                    <select
                      aria-label="排序方式"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortKey)}
                      className="apple-input px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
                    >
                      <option value="expiry">按到期最近</option>
                      <option value="price">按月均费用最高</option>
                      <option value="manual">手动拖拽排序</option>
                      <option value="updated">按最近修改</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Active Tag Filter Pills (appears cleanly whenever user adds tags) */}
              {activeView === 'list' && allActiveTags.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTag(null)}
                    className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: activeTag === null ? 'var(--brand-soft)' : 'var(--bg-tint)',
                      color: activeTag === null ? 'var(--brand-ink)' : 'var(--ink-3)',
                    }}
                  >
                    全部标签
                  </button>
                  {allActiveTags.map((tag) => {
                    const selected = activeTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setActiveTag(selected ? null : tag)}
                        className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selected ? 'var(--cta-bg)' : 'var(--bg-tint)',
                          color: selected ? 'var(--cta-ink)' : 'var(--ink-2)',
                        }}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeView === 'list' && sortBy === 'manual' && (
                <p className="text-xs -mt-2" style={{ color: 'var(--ink-3)' }}>
                  按住卡片左上角把手即可拖拽调整优先级顺序，松手后自动保存在本机
                </p>
              )}

              {/* Content View */}
              {!hydrated ? (
                <div className="py-16 text-center text-sm" style={{ color: 'var(--ink-3)' }}>
                  正在加载本机记录…
                </div>
              ) : activeView === 'insights' ? (
                <motion.div
                  key="insights"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={APPLE_SPRING}
                >
                  <Suspense
                    fallback={
                      <div
                        className="apple-card rounded-[20px] p-10 text-center text-xs"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        正在绘制趋势图表…
                      </div>
                    }
                  >
                    <InsightsPanel
                      items={items}
                      todayStr={todayStr}
                      onSelectBucket={(bucket) => {
                        if (bucket === 'overdue' || bucket === '3d' || bucket === '7d') {
                          selectFilterAndShowList('urgent');
                        } else {
                          selectFilterAndShowList('all');
                        }
                      }}
                    />
                  </Suspense>
                </motion.div>
              ) : filteredItems.length === 0 ? (
                <div className="apple-card rounded-[22px] p-10 text-center space-y-3">
                  <div className="text-base font-semibold" style={{ color: 'var(--ink-1)' }}>
                    {searchQuery || activeTag ? '没有找到匹配的记录' : '这里暂时还是空的'}
                  </div>
                  <p
                    className="text-xs max-w-sm mx-auto leading-relaxed"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {searchQuery || activeTag
                      ? '换个关键词或清空标签筛选试试。'
                      : '你可以套用模板、按生产日期自动算保质期，或者创建自己的专属生活分类。'}
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2">
                    {searchQuery || activeTag ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSearchQuery('');
                          setActiveTag(null);
                        }}
                      >
                        清空筛选条件
                      </Button>
                    ) : (
                      <Button variant="primary" size="md" onClick={openAddModal}>
                        <Plus className="w-4 h-4" />
                        记一条新提醒
                      </Button>
                    )}
                  </div>
                </div>
              ) : isManualDrag ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={filteredItems.map((i) => i.id)}
                    strategy={rectSortingStrategy}
                  >
                    <section
                      aria-label="可拖拽排序的提醒卡片列表"
                      className="grid grid-cols-1 lg:grid-cols-2 gap-4"
                    >
                      {filteredItems.map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          todayStr={todayStr}
                          categoryMap={categoryMap}
                          draggable
                          onExportIcs={handleExportSingleIcs}
                          onRenew={handleRenewItem}
                          onToggleArchive={handleToggleArchive}
                          onEdit={(target) => {
                            setEditingItem(target);
                            setAddModalOpen(true);
                          }}
                          onDelete={handleDeleteItem}
                        />
                      ))}
                    </section>
                  </SortableContext>
                </DndContext>
              ) : (
                <section
                  aria-label="提醒卡片列表"
                  className="grid grid-cols-1 lg:grid-cols-2 gap-4"
                >
                  {filteredItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      todayStr={todayStr}
                      categoryMap={categoryMap}
                      onExportIcs={handleExportSingleIcs}
                      onRenew={handleRenewItem}
                      onToggleArchive={handleToggleArchive}
                      onEdit={(target) => {
                        setEditingItem(target);
                        setAddModalOpen(true);
                      }}
                      onDelete={handleDeleteItem}
                    />
                  ))}
                </section>
              )}
            </div>
          </main>

          {/* Mobile Translucent Apple Tab Bar */}
          <nav
            aria-label="移动端底部导航"
            className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t px-2 pt-1.5 safe-bottom grid grid-cols-4 gap-1 apple-vibrancy"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => selectFilterAndShowList('all')}
              className="flex flex-col items-center justify-center py-1 rounded-2xl text-[11px] font-medium cursor-pointer active:scale-[0.92] transition-transform duration-150"
              style={{
                color:
                  activeView === 'list' && activeFilter !== 'archived'
                    ? 'var(--brand)'
                    : 'var(--ink-3)',
              }}
            >
              <Home className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
              总览
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="flex flex-col items-center justify-center py-1 rounded-2xl text-[11px] font-semibold cursor-pointer active:scale-[0.92] transition-transform duration-150"
              style={{ color: 'var(--brand)' }}
            >
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center -mt-1 mb-0.5 shadow-sm"
                style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              >
                <Plus className="w-4 h-4" strokeWidth={2.2} />
              </span>
              快捷记
            </button>

            <button
              type="button"
              onClick={() => setCalendarModalOpen(true)}
              className="flex flex-col items-center justify-center py-1 rounded-2xl text-[11px] font-medium cursor-pointer active:scale-[0.92] transition-transform duration-150"
              style={{ color: 'var(--ink-2)' }}
            >
              <CalendarPlus className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
              导日历
            </button>

            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="flex flex-col items-center justify-center py-1 rounded-2xl text-[11px] font-medium cursor-pointer active:scale-[0.92] transition-transform duration-150"
              style={{ color: 'var(--ink-2)' }}
            >
              <DatabaseBackup className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
              备份
            </button>
          </nav>

          {/* Modals */}
          <AddEditModal
            open={addModalOpen}
            editingItem={editingItem}
            defaultCategory={defaultModalCategory}
            categories={allCategories}
            categoryMap={categoryMap}
            customTemplates={customTemplates}
            onOpenCategoryManager={() => setCategoryModalOpen(true)}
            onSaveCustomTemplate={handleSaveCustomTemplate}
            onDeleteCustomTemplate={handleDeleteCustomTemplate}
            onClose={() => {
              setAddModalOpen(false);
              setEditingItem(null);
            }}
            onSave={handleSaveItem}
            onDelete={handleDeleteItem}
          />

          <CategoryManagerModal
            open={categoryModalOpen}
            categories={allCategories}
            onClose={() => setCategoryModalOpen(false)}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
          />

          <CalendarModal
            open={calendarModalOpen}
            items={items}
            categories={allCategories}
            categoryMap={categoryMap}
            onClose={() => setCalendarModalOpen(false)}
            onExportSuccess={(count) =>
              toast.success(`已打包导出 ${count} 条到期提醒 (.ics)`, {
                description: '点开下载文件即可写入系统原生闹钟日历',
              })
            }
          />

          <BackupModal
            open={backupModalOpen}
            items={items}
            customCategories={customCategories}
            customTemplates={customTemplates}
            activePresetName={activeThemeMeta.name}
            activeAccent={activeAccent}
            canInstallPwa={Boolean(installPrompt)}
            onTriggerInstallPwa={() => void handleTriggerInstall()}
            onOpenAppearance={() => {
              setBackupModalOpen(false);
              setAppearanceModalOpen(true);
            }}
            onImportBackup={handleImportBackup}
            onClearDemoItems={handleClearDemo}
            onRestoreDemoItems={handleRestoreDemo}
            onClose={() => setBackupModalOpen(false)}
          />

          <AppearanceModal
            open={appearanceModalOpen}
            preference={themePref}
            onChange={setThemePref}
            onClose={() => setAppearanceModalOpen(false)}
          />

          <Toaster
            position="bottom-center"
            theme={themeMode}
            richColors
            offset={{ bottom: 72 }}
            mobileOffset={{ bottom: 78 }}
          />
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}

function KeepFreshBrandMark({ accent, size }: { accent: string; size: 'sm' | 'md' }) {
  const ink = getReadableOnColor(accent);
  const dim = size === 'sm' ? 'w-8 h-8 rounded-[9px]' : 'w-9 h-9 rounded-[11px]';
  return (
    <span
      aria-hidden="true"
      className={`${dim} shrink-0 inline-flex items-center justify-center relative overflow-hidden`}
      style={{
        backgroundColor: accent,
        backgroundImage: `linear-gradient(155deg, color-mix(in srgb, ${accent} 78%, white) 0%, ${accent} 55%, color-mix(in srgb, ${accent} 76%, black) 100%)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.38), 0 4px 12px -3px color-mix(in srgb, ${accent} 52%, transparent)`,
        color: ink,
      }}
    >
      <svg viewBox="0 0 24 24" className={size === 'sm' ? 'w-4.5 h-4.5' : 'w-5 h-5'} fill="none">
        <circle
          cx="12"
          cy="12"
          r="7.6"
          stroke="currentColor"
          strokeOpacity="0.34"
          strokeWidth="1.9"
        />
        <path
          d="M12 4.4A7.6 7.6 0 1 1 6.1 16.8"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M9.1 12.2l2 2 4.1-4.3"
          stroke="currentColor"
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function AppleSmartTile({
  icon,
  iconBg,
  label,
  value,
  sub,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: string;
  active: boolean;
  onClick: () => void;
}) {
  const iconInk = getReadableOnColor(iconBg);
  return (
    <button
      type="button"
      onClick={onClick}
      className="apple-card-interactive text-left rounded-[22px] p-4 cursor-pointer active:scale-[0.97]"
      style={{
        backgroundImage: `radial-gradient(156px 104px at 14% 12%, color-mix(in srgb, ${iconBg} 15%, transparent), transparent 74%), var(--glass-sheen)`,
        boxShadow: active
          ? `0 0 0 1.5px color-mix(in srgb, ${iconBg} 72%, transparent), var(--shadow-card), var(--glass-rim)`
          : undefined,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0"
          style={{
            backgroundColor: iconBg,
            color: iconInk,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.34), 0 4px 10px -3px color-mix(in srgb, ${iconBg} 50%, transparent)`,
          }}
        >
          {icon}
        </span>
        <span
          className="text-[26px] md:text-[30px] font-bold leading-none tabular-nums tracking-[-0.03em]"
          style={{ color: 'var(--ink-1)' }}
        >
          {value}
        </span>
      </div>
      <div
        className="mt-3 text-[13px] font-semibold tracking-[-0.01em]"
        style={{ color: 'var(--ink-1)' }}
      >
        {label}
      </div>
      <div className="mt-0.5 text-[11px] truncate tabular-nums" style={{ color: 'var(--ink-3)' }}>
        {sub}
      </div>
    </button>
  );
}

function SidebarNavItem({
  active,
  icon,
  label,
  count,
  highlight,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  count?: number;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative w-full h-10 px-2.5 rounded-[12px] text-[13px] font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors duration-150 active:scale-[0.98]"
      style={{
        color: active ? 'var(--brand-ink)' : 'var(--ink-1)',
      }}
    >
      {active && (
        <motion.span
          layoutId="kf-apple-sidebar"
          transition={APPLE_SPRING}
          className="absolute inset-0 rounded-[12px]"
          style={{ backgroundColor: 'var(--brand-soft)' }}
        />
      )}
      <span className="relative z-10 flex items-center gap-2.5 min-w-0 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {typeof count === 'number' && (
        <span
          className="relative z-10 text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded-full"
          style={{
            color: highlight
              ? 'var(--danger-ink)'
              : active
                ? 'var(--brand-ink)'
                : 'var(--ink-3)',
          }}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function MobilePill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer tabular-nums transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.94] ${
        active ? '' : 'apple-frost-pill'
      }`}
      style={{
        backgroundColor: active ? 'var(--cta-bg)' : undefined,
        color: active ? 'var(--cta-ink)' : 'var(--ink-1)',
        boxShadow: active
          ? 'inset 0 1px 0 rgba(255,255,255,0.3), 0 3px 10px color-mix(in srgb, var(--brand) 32%, transparent)'
          : undefined,
      }}
    >
      {label}
    </button>
  );
}
