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
  CalendarPlus,
  DatabaseBackup,
  Home,
  Layers,
  LayoutGrid,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {
  CATEGORY_LIST,
  CATEGORY_MAP,
  type CategoryId,
  type ReminderItem,
} from './types/item';
import { buildStarterDemoItems } from './data/templates';
import {
  advanceBillingDate,
  getDaysRemaining,
  getTodayString,
  summarizeItems,
} from './utils/dateCalc';
import { buildIcsForItem, downloadIcsFile } from './utils/icsExport';
import {
  loadSavedTheme,
  loadStoredItems,
  mergeImportedItems,
  saveStoredItems,
  saveTheme,
  type ThemeMode,
} from './utils/storage';
import { CategoryIcon } from './components/CategoryIcon';
import { ItemCard } from './components/ItemCard';
import { AddEditModal } from './components/AddEditModal';
import { CalendarModal } from './components/CalendarModal';
import { BackupModal } from './components/BackupModal';
import { Button } from './components/ui/button';
import { TooltipProvider } from './components/ui/tooltip';

const InsightsPanel = lazy(() =>
  import('./components/InsightsPanel').then((mod) => ({ default: mod.InsightsPanel })),
);

type FilterTab = 'all' | 'urgent' | CategoryId | 'archived';
type SortKey = 'expiry' | 'price' | 'manual' | 'updated';
type MainView = 'list' | 'insights';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export default function App() {
  const todayStr = getTodayString();
  const desktopSearchRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<ReminderItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());

  const [activeView, setActiveView] = useState<MainView>('list');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('expiry');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReminderItem | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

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
      if (isTyping || addModalOpen || calendarModalOpen || backupModalOpen) return;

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
  }, [addModalOpen, calendarModalOpen, backupModalOpen]);

  // Load items from IndexedDB / localStorage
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

  const summary = useMemo(() => summarizeItems(items, todayStr), [items, todayStr]);
  const demoCount = useMemo(() => items.filter((i) => i.isDemo).length, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (activeFilter === 'archived') {
        if (item.status !== 'archived') return false;
      } else {
        if (item.status !== 'active') return false;
        if (activeFilter === 'urgent') {
          if (getDaysRemaining(item.expiryDate, todayStr) > 7) return false;
        } else if (activeFilter !== 'all') {
          if (item.category !== activeFilter) return false;
        }
      }

      if (q) {
        const hay =
          `${item.name} ${item.notes ?? ''} ${CATEGORY_MAP[item.category].label}`.toLowerCase();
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
        return (b.price ?? 0) - (a.price ?? 0);
      }
      if (sortBy === 'updated') {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      return a.expiryDate.localeCompare(b.expiryDate);
    });
  }, [items, activeFilter, searchQuery, sortBy, todayStr]);

  const defaultModalCategory: CategoryId =
    activeFilter === 'subscription' ||
    activeFilter === 'medicine' ||
    activeFilter === 'fridge' ||
    activeFilter === 'document'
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

  const handleExportSingleIcs = (item: ReminderItem) => {
    const ics = buildIcsForItem(item);
    const safeSlug = item.name.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24) || 'reminder';
    downloadIcsFile(ics, `keepfresh-${safeSlug}.ics`);
    toast.success(`已导出「${item.name}」日历文件`, {
      description: '点开下载的 .ics 即可写入系统原生闹钟提醒',
    });
  };

  const handleRenewSubscription = (item: ReminderItem) => {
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
    toast.success('已载入 5 条演示示例');
  };

  const handleImportItems = (incoming: ReminderItem[], mode: 'merge' | 'replace') => {
    persistItems((prev) => (mode === 'merge' ? mergeImportedItems(prev, incoming) : incoming));
    toast.success(
      mode === 'merge' ? `已合并 ${incoming.length} 条记录` : `已恢复 ${incoming.length} 条记录`,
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
        : activeFilter === 'archived'
          ? '已归档记录'
          : CATEGORY_MAP[activeFilter].label;

  const isManualDrag = sortBy === 'manual' && !searchQuery.trim();

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <div className="min-h-screen flex flex-col md:flex-row">
          {/* Desktop Sidebar (260px fixed width, quiet chrome on 4px grid) */}
          <aside
            className="hidden md:flex md:w-[260px] shrink-0 flex-col border-r sticky top-0 h-screen"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* Brand */}
            <div className="px-5 pt-5 pb-4 flex items-center gap-3">
              <img
                src="./favicon.svg"
                alt="保鲜防忘图标"
                className="w-8 h-8 rounded-[9px] shrink-0"
              />
              <div className="min-w-0">
                <h1
                  className="text-[15px] font-semibold tracking-[-0.015em] leading-tight"
                  style={{ color: 'var(--ink-1)' }}
                >
                  保鲜防忘
                </h1>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-3)' }}>
                  KeepFresh · 家庭到期与续费
                </p>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="px-4 pb-4">
              <Button variant="primary" size="md" onClick={openAddModal} className="w-full justify-between px-3.5">
                <span className="inline-flex items-center gap-2">
                  <Plus className="w-4 h-4" strokeWidth={1.8} />
                  记一条提醒
                </span>
                <span className="text-[10px] font-mono opacity-65 px-1.5 py-0.5 rounded bg-black/10">
                  N
                </span>
              </Button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto" aria-label="主导航">
              <SidebarNavItem
                active={activeView === 'list' && activeFilter === 'all'}
                icon={<Layers className="w-4 h-4" strokeWidth={1.65} />}
                label="全部有效提醒"
                count={summary.activeCount}
                onClick={() => selectFilterAndShowList('all')}
              />
              <SidebarNavItem
                active={activeView === 'list' && activeFilter === 'urgent'}
                icon={<AlertTriangle className="w-4 h-4" strokeWidth={1.65} />}
                label="7 天内临期"
                count={summary.dueWithin7DaysCount}
                highlight={summary.dueWithin7DaysCount > 0}
                onClick={() => selectFilterAndShowList('urgent')}
              />
              <SidebarNavItem
                active={activeView === 'insights'}
                icon={<BarChart3 className="w-4 h-4" strokeWidth={1.65} />}
                label="到期与花销洞察"
                onClick={() => setActiveView('insights')}
              />

              <div
                className="pt-5 pb-1.5 px-3 text-[11px] font-medium"
                style={{ color: 'var(--ink-3)' }}
              >
                按场景分类
              </div>

              {CATEGORY_LIST.map((cat) => (
                <SidebarNavItem
                  key={cat.id}
                  active={activeView === 'list' && activeFilter === cat.id}
                  icon={<CategoryIcon category={cat.id} className="w-4 h-4" />}
                  label={cat.label}
                  count={summary.countsByCategory[cat.id]}
                  onClick={() => selectFilterAndShowList(cat.id)}
                />
              ))}

              <div className="pt-3">
                <SidebarNavItem
                  active={activeView === 'list' && activeFilter === 'archived'}
                  icon={<Archive className="w-4 h-4" strokeWidth={1.65} />}
                  label="已用完 / 已归档"
                  count={summary.archivedCount}
                  onClick={() => selectFilterAndShowList('archived')}
                />
              </div>
            </nav>

            {/* Bottom Utility Actions */}
            <div
              className="p-3.5 border-t space-y-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Button
                variant="soft"
                size="sm"
                onClick={() => setCalendarModalOpen(true)}
                className="w-full justify-start px-3 h-9"
              >
                <CalendarPlus className="w-4 h-4" strokeWidth={1.65} />
                导出到系统日历 (.ics)
              </Button>

              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setBackupModalOpen(true)}
                  className="h-9"
                >
                  <DatabaseBackup className="w-3.5 h-3.5" strokeWidth={1.65} />
                  备份设置
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  className="h-9"
                >
                  {theme === 'light' ? (
                    <Moon className="w-3.5 h-3.5" strokeWidth={1.65} />
                  ) : (
                    <Sun className="w-3.5 h-3.5" strokeWidth={1.65} />
                  )}
                  {theme === 'light' ? '暗黑' : '浅色'}
                </Button>
              </div>
            </div>
          </aside>

          {/* Mobile Sticky Header */}
          <header
            className="md:hidden sticky top-0 z-30 border-b px-4 py-3 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
              borderColor: 'var(--border-subtle)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="./favicon.svg"
                alt="保鲜防忘"
                className="w-8 h-8 rounded-[9px] shrink-0"
              />
              <div className="min-w-0">
                <div
                  className="text-sm font-semibold tracking-[-0.01em] leading-tight"
                  style={{ color: 'var(--ink-1)' }}
                >
                  保鲜防忘
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-3)' }}>
                  本地离线 · 原生日历提醒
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
                <Search className="w-4 h-4" strokeWidth={1.65} />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="切换明暗主题"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              >
                {theme === 'light' ? (
                  <Moon className="w-4 h-4" strokeWidth={1.65} />
                ) : (
                  <Sun className="w-4 h-4" strokeWidth={1.65} />
                )}
              </Button>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="flex-1 min-w-0 pb-24 md:pb-12">
            <div className="max-w-[1120px] mx-auto px-4 md:px-8 pt-4 md:pt-7 space-y-5">
              {/* Mobile expandable search */}
              <AnimatePresence>
                {mobileSearchOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="md:hidden relative"
                  >
                    <Search
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--ink-3)' }}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setActiveView('list');
                      }}
                      placeholder="搜索药品、食材、会员或存放位置"
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl border text-sm"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-1)',
                      }}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="清空搜索"
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Quiet Editorial Stat Strip (Pure numbers + comparison, zero filler icons) */}
              <section
                aria-label="关键概览"
                className="grid grid-cols-2 lg:grid-cols-3 gap-3.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    selectFilterAndShowList(activeFilter === 'urgent' ? 'all' : 'urgent')
                  }
                  className="surface-card text-left rounded-[16px] p-4 md:p-5 cursor-pointer transition-[transform,border-color] duration-150 ease-out active:scale-[0.99]"
                  style={{
                    backgroundColor:
                      summary.dueWithin7DaysCount > 0 ? 'var(--danger-bg)' : 'var(--bg-surface)',
                    borderColor:
                      summary.dueWithin7DaysCount > 0
                        ? 'var(--danger-border)'
                        : 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="text-xs font-medium"
                    style={{
                      color:
                        summary.dueWithin7DaysCount > 0 ? 'var(--danger-ink)' : 'var(--ink-3)',
                    }}
                  >
                    7 天内临期
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span
                      className="text-[28px] md:text-[32px] font-semibold leading-none tabular-nums tracking-[-0.03em]"
                      style={{
                        color:
                          summary.dueWithin7DaysCount > 0 ? 'var(--danger-ink)' : 'var(--ink-1)',
                      }}
                    >
                      {summary.dueWithin7DaysCount}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                      项
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                    {summary.overdueCount > 0
                      ? `其中 ${summary.overdueCount} 项已过期，建议优先处理`
                      : summary.dueWithin7DaysCount > 0
                        ? '点击仅查看临期事项'
                        : '近一周暂无到期压力'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectFilterAndShowList('subscription')}
                  className="surface-card text-left rounded-[16px] p-4 md:p-5 cursor-pointer transition-[transform,border-color] duration-150 ease-out active:scale-[0.99]"
                >
                  <div className="text-xs font-medium" style={{ color: 'var(--ink-3)' }}>
                    月均会员花销
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span
                      className="text-[28px] md:text-[32px] font-semibold leading-none tabular-nums tracking-[-0.03em]"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      ¥{summary.monthlySubscriptionSpend.toFixed(0)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                      /月
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                    折合全年约 ¥{summary.yearlySubscriptionSpend.toFixed(0)}
                  </div>
                </button>

                <div className="hidden lg:flex flex-col justify-between surface-card rounded-[16px] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium" style={{ color: 'var(--ink-3)' }}>
                      有效托管总数
                    </span>
                    {summary.autoRenewSoonCount > 0 && (
                      <span
                        className="text-[11px] font-medium px-2 py-0.5 rounded-md border"
                        style={{
                          backgroundColor: 'var(--warn-bg)',
                          borderColor: 'var(--warn-border)',
                          color: 'var(--warn-ink)',
                        }}
                      >
                        {summary.autoRenewSoonCount} 项将自动扣费
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span
                      className="text-[32px] font-semibold leading-none tabular-nums tracking-[-0.03em]"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {summary.activeCount}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                      条进行中
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                    涵盖会员 {summary.countsByCategory.subscription} · 药箱{' '}
                    {summary.countsByCategory.medicine} · 冰箱 {summary.countsByCategory.fridge} ·
                    证件 {summary.countsByCategory.document}
                  </div>
                </div>
              </section>

              {/* Subtle Demo Strip */}
              {demoCount > 0 && (
                <div
                  className="surface-card rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ color: 'var(--ink-2)' }}
                >
                  <span>
                    当前包含 <strong className="font-semibold">{demoCount} 条示例数据</strong>
                    ，方便体验倒计时、图表洞察与日历导出
                  </span>
                  <Button variant="ghost" size="xs" onClick={handleClearDemo}>
                    一键清空示例
                  </Button>
                </div>
              )}

              {/* Mobile Horizontal Category Pills */}
              {activeView === 'list' && (
                <div className="md:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  <MobilePill
                    active={activeFilter === 'all'}
                    label={`全部 ${summary.activeCount}`}
                    onClick={() => setActiveFilter('all')}
                  />
                  {CATEGORY_LIST.map((cat) => (
                    <MobilePill
                      key={cat.id}
                      active={activeFilter === cat.id}
                      label={`${cat.shortLabel} ${summary.countsByCategory[cat.id]}`}
                      onClick={() => setActiveFilter(cat.id)}
                    />
                  ))}
                  <MobilePill
                    active={activeFilter === 'archived'}
                    label={`已归档 ${summary.archivedCount}`}
                    onClick={() => setActiveFilter('archived')}
                  />
                </div>
              )}

              {/* Main Toolbar: Title + View Segmented Switcher + Search + Sort */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <h2
                      className="text-base md:text-[18px] font-semibold tracking-[-0.015em] truncate"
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

                  {/* Motion shared-element view switcher */}
                  <div
                    className="inline-flex items-center p-0.5 rounded-[10px] border shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-tint)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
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
                          className="relative px-2.5 py-1 rounded-[8px] text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                          style={{
                            color: active ? 'var(--ink-1)' : 'var(--ink-3)',
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="kf-view-pill"
                              transition={{ duration: 0.2, ease: EASE_OUT }}
                              className="absolute inset-0 rounded-[8px] border shadow-xs"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            />
                          )}
                          <Icon className="w-3.5 h-3.5 relative z-10" strokeWidth={1.65} />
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
                        className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--ink-3)' }}
                      />
                      <input
                        ref={desktopSearchRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索名称或备注"
                        className="w-full pl-8 pr-8 py-1.5 rounded-[10px] border text-xs"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--ink-1)',
                        }}
                      />
                      {!searchQuery && (
                        <span className="kbd-cap absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                          /
                        </span>
                      )}
                    </div>

                    <span className="sm:hidden text-xs" style={{ color: 'var(--ink-3)' }}>
                      排序方式
                    </span>
                    <select
                      aria-label="排序方式"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortKey)}
                      className="px-2.5 py-1.5 rounded-[10px] border text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--ink-2)',
                      }}
                    >
                      <option value="expiry">按到期最近</option>
                      <option value="price">按费用最高</option>
                      <option value="manual">手动拖拽排序</option>
                      <option value="updated">按最近修改</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Manual Drag Hint */}
              {activeView === 'list' && sortBy === 'manual' && (
                <p className="text-xs -mt-2" style={{ color: 'var(--ink-3)' }}>
                  按住卡片左上角把手即可上下拖拽调整顺序，松手后自动保存在本机
                </p>
              )}

              {/* Content Body */}
              {!hydrated ? (
                <div className="py-16 text-center text-sm" style={{ color: 'var(--ink-3)' }}>
                  正在加载本机记录…
                </div>
              ) : activeView === 'insights' ? (
                <motion.div
                  key="insights"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <Suspense
                    fallback={
                      <div
                        className="surface-card rounded-[18px] p-10 text-center text-xs"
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
                <div className="surface-card rounded-[18px] p-10 text-center space-y-3">
                  <div className="text-base font-semibold" style={{ color: 'var(--ink-1)' }}>
                    {searchQuery ? '没有找到匹配的记录' : '这里暂时还是空的'}
                  </div>
                  <p
                    className="text-xs max-w-sm mx-auto leading-relaxed"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {searchQuery
                      ? '换个关键词试试，或切回「全部有效提醒」查看所有条目。'
                      : '挑一个常用生活模板（如鲜牛奶、布洛芬、iCloud 续费或驾照换证），3 秒即可建立第一条到期提醒。'}
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2">
                    {searchQuery ? (
                      <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                        清空搜索词
                      </Button>
                    ) : (
                      <Button variant="primary" size="md" onClick={openAddModal}>
                        <Plus className="w-4 h-4" />
                        用常用模板记一条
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
                          draggable
                          onExportIcs={handleExportSingleIcs}
                          onRenew={handleRenewSubscription}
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
                      onExportIcs={handleExportSingleIcs}
                      onRenew={handleRenewSubscription}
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

          {/* Mobile Fixed Bottom App Tab Bar */}
          <nav
            aria-label="移动端底部导航"
            className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t px-2 pt-1.5 safe-bottom grid grid-cols-4 gap-1"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-surface) 95%, transparent)',
              borderColor: 'var(--border-subtle)',
              backdropFilter: 'blur(14px)',
            }}
          >
            <button
              type="button"
              onClick={() => selectFilterAndShowList('all')}
              className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium cursor-pointer active:scale-[0.95] transition-transform duration-150"
              style={{
                color:
                  activeView === 'list' && activeFilter !== 'archived'
                    ? 'var(--brand)'
                    : 'var(--ink-3)',
              }}
            >
              <Home className="w-5 h-5 mb-0.5" strokeWidth={1.65} />
              总览
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-semibold cursor-pointer active:scale-[0.95] transition-transform duration-150"
              style={{ color: 'var(--brand)' }}
            >
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center -mt-1 mb-0.5 shadow-sm"
                style={{ backgroundColor: 'var(--cta-bg)', color: 'var(--cta-ink)' }}
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
              </span>
              快捷记
            </button>

            <button
              type="button"
              onClick={() => setCalendarModalOpen(true)}
              className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium cursor-pointer active:scale-[0.95] transition-transform duration-150"
              style={{ color: 'var(--ink-2)' }}
            >
              <CalendarPlus className="w-5 h-5 mb-0.5" strokeWidth={1.65} />
              导日历
            </button>

            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium cursor-pointer active:scale-[0.95] transition-transform duration-150"
              style={{ color: 'var(--ink-2)' }}
            >
              <DatabaseBackup className="w-5 h-5 mb-0.5" strokeWidth={1.65} />
              备份
            </button>
          </nav>

          {/* Accessible Radix Modals */}
          <AddEditModal
            open={addModalOpen}
            editingItem={editingItem}
            defaultCategory={defaultModalCategory}
            onClose={() => {
              setAddModalOpen(false);
              setEditingItem(null);
            }}
            onSave={handleSaveItem}
            onDelete={handleDeleteItem}
          />

          <CalendarModal
            open={calendarModalOpen}
            items={items}
            onClose={() => setCalendarModalOpen(false)}
            onExportSuccess={(count) =>
              toast.success(`已打包导出 ${count} 条到期提醒 (.ics)`, {
                description: '双击或用手机系统日历打开即可生效',
              })
            }
          />

          <BackupModal
            open={backupModalOpen}
            items={items}
            theme={theme}
            canInstallPwa={Boolean(installPrompt)}
            onTriggerInstallPwa={() => void handleTriggerInstall()}
            onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            onImportItems={handleImportItems}
            onClearDemoItems={handleClearDemo}
            onRestoreDemoItems={handleRestoreDemo}
            onClose={() => setBackupModalOpen(false)}
          />

          {/* Emil Kowalski's Sonner Toast Stack */}
          <Toaster
            position="bottom-center"
            theme={theme}
            richColors
            offset={{ bottom: 72 }}
            mobileOffset={{ bottom: 78 }}
          />
        </div>
      </TooltipProvider>
    </MotionConfig>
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
      className="relative w-full h-9 px-3 rounded-[10px] text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors duration-150"
      style={{
        color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
      }}
    >
      {active && (
        <motion.span
          layoutId="kf-sidebar-active"
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="absolute inset-0 rounded-[10px]"
          style={{ backgroundColor: 'var(--brand-soft)' }}
        />
      )}
      <span className="relative z-10 flex items-center gap-2.5 min-w-0 truncate">
        <span className="shrink-0 opacity-85">{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      {typeof count === 'number' && (
        <span
          className="relative z-10 text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded-md"
          style={{
            backgroundColor: highlight
              ? 'var(--danger-bg)'
              : active
                ? 'var(--bg-surface)'
                : 'transparent',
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
      className="shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer tabular-nums transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.96]"
      style={{
        backgroundColor: active ? 'var(--cta-bg)' : 'var(--bg-surface)',
        borderColor: active ? 'var(--cta-bg)' : 'var(--border-subtle)',
        color: active ? 'var(--cta-ink)' : 'var(--ink-2)',
      }}
    >
      {label}
    </button>
  );
}
