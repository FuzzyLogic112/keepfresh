import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  CalendarPlus,
  DatabaseBackup,
  Home,
  Layers,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Wallet,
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

type FilterTab = 'all' | 'urgent' | CategoryId | 'archived';
type SortKey = 'expiry' | 'price' | 'updated';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const todayStr = getTodayString();

  const [items, setItems] = useState<ReminderItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());

  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('expiry');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReminderItem | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const showToast = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  // Capture PWA install prompt if browser supports it
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  // Load items from IndexedDB / localStorage on mount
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
        const hay = `${item.name} ${item.notes ?? ''} ${CATEGORY_MAP[item.category].label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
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
    persistItems((prev) => {
      const exists = prev.some((i) => i.id === saved.id);
      if (exists) return prev.map((i) => (i.id === saved.id ? saved : i));
      return [saved, ...prev];
    });
    showToast(editingItem ? `已更新「${saved.name}」` : `已记录「${saved.name}」`);
    setEditingItem(null);
  };

  const handleExportSingleIcs = (item: ReminderItem) => {
    const ics = buildIcsForItem(item);
    const safeSlug = item.name.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24) || 'reminder';
    downloadIcsFile(ics, `keepfresh-${safeSlug}.ics`);
    showToast(`已导出「${item.name}」日历文件，点开即可加入提醒`);
  };

  const handleRenewSubscription = (item: ReminderItem) => {
    const nextDate = advanceBillingDate(item.expiryDate, item.cycle ?? 'monthly', item.customCycleDays);
    persistItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, expiryDate: nextDate, updatedAt: new Date().toISOString(), isDemo: false }
          : i,
      ),
    );
    showToast(`已顺延「${item.name}」至 ${nextDate}`);
  };

  const handleToggleArchive = (item: ReminderItem) => {
    const nextStatus = item.status === 'active' ? 'archived' : 'active';
    persistItems((prev) =>
      prev.map((i) =>
        i.id === item.id ? { ...i, status: nextStatus, updatedAt: new Date().toISOString() } : i,
      ),
    );
    showToast(
      nextStatus === 'archived'
        ? `已归档「${item.name}」`
        : `已恢复跟踪「${item.name}」`,
    );
  };

  const handleDeleteItem = (item: ReminderItem) => {
    persistItems((prev) => prev.filter((i) => i.id !== item.id));
    showToast(`已删除「${item.name}」`);
  };

  const handleClearDemo = () => {
    persistItems((prev) => prev.filter((i) => !i.isDemo));
    showToast('已清空演示数据，可以开始记录你的真实事项');
  };

  const handleRestoreDemo = () => {
    persistItems((prev) => mergeImportedItems(prev, buildStarterDemoItems(todayStr)));
    showToast('已载入 5 条演示示例');
  };

  const handleImportItems = (incoming: ReminderItem[], mode: 'merge' | 'replace') => {
    persistItems((prev) => (mode === 'merge' ? mergeImportedItems(prev, incoming) : incoming));
    showToast(mode === 'merge' ? `已合并 ${incoming.length} 条记录` : `已恢复 ${incoming.length} 条记录`);
  };

  const handleTriggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('应用已开始安装到桌面');
      setInstallPrompt(null);
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setAddModalOpen(true);
  };

  const currentHeading =
    activeFilter === 'all'
      ? '全部有效提醒'
      : activeFilter === 'urgent'
        ? '7 天内临期与已过期'
        : activeFilter === 'archived'
          ? '已归档记录'
          : CATEGORY_MAP[activeFilter].label;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        className="hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col border-r sticky top-0 h-screen"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Brand */}
        <div className="px-5 pt-5 pb-4 flex items-center gap-3">
          <img src="./favicon.svg" alt="KeepFresh 图标" className="w-9 h-9 rounded-xl shrink-0" />
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight" style={{ color: 'var(--ink-1)' }}>
              保鲜防忘
            </h1>
            <p className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
              KeepFresh · 家庭到期与续费管家
            </p>
          </div>
        </div>

        {/* Primary Add CTA */}
        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={openAddModal}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--bg-surface)' }}
          >
            <Plus className="w-4 h-4" />
            记一条提醒
          </button>
        </div>

        {/* Category Navigation */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto" aria-label="主导航">
          <SidebarNavItem
            active={activeFilter === 'all'}
            icon={<Layers className="w-4 h-4" />}
            label="全部有效提醒"
            count={summary.activeCount}
            onClick={() => setActiveFilter('all')}
          />
          <SidebarNavItem
            active={activeFilter === 'urgent'}
            icon={<AlertTriangle className="w-4 h-4" />}
            label="7 天内临期"
            count={summary.dueWithin7DaysCount}
            highlight={summary.dueWithin7DaysCount > 0}
            onClick={() => setActiveFilter('urgent')}
          />

          <div
            className="pt-3 pb-1 px-2.5 text-[11px] font-semibold"
            style={{ color: 'var(--ink-3)' }}
          >
            按场景分类
          </div>

          {CATEGORY_LIST.map((cat) => (
            <SidebarNavItem
              key={cat.id}
              active={activeFilter === cat.id}
              icon={<CategoryIcon category={cat.id} className="w-4 h-4" />}
              label={cat.label}
              count={summary.countsByCategory[cat.id]}
              onClick={() => setActiveFilter(cat.id)}
            />
          ))}

          <div className="pt-2">
            <SidebarNavItem
              active={activeFilter === 'archived'}
              icon={<Archive className="w-4 h-4" />}
              label="已用完 / 已归档"
              count={summary.archivedCount}
              onClick={() => setActiveFilter('archived')}
            />
          </div>
        </nav>

        {/* Bottom Utility Actions */}
        <div
          className="p-3.5 border-t space-y-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setCalendarModalOpen(true)}
            className="w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-ink)' }}
          >
            <CalendarPlus className="w-4 h-4" />
            一键导出到系统日历 (.ics)
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-2)',
              }}
            >
              <DatabaseBackup className="w-3.5 h-3.5" />
              备份设置
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-2)',
              }}
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'light' ? '暗黑' : '浅色'}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Sticky Header */}
      <header
        className="md:hidden sticky top-0 z-30 border-b px-4 py-3 flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
          borderColor: 'var(--border-subtle)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="./favicon.svg" alt="KeepFresh" className="w-8 h-8 rounded-lg shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight" style={{ color: 'var(--ink-1)' }}>
              保鲜防忘
            </div>
            <div className="text-[11px] truncate" style={{ color: 'var(--ink-3)' }}>
              离线可用 · 本地守护
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="搜索记录"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: mobileSearchOpen ? 'var(--brand-soft)' : 'var(--bg-canvas)',
              borderColor: mobileSearchOpen ? 'var(--brand)' : 'var(--border-subtle)',
              color: mobileSearchOpen ? 'var(--brand-ink)' : 'var(--ink-2)',
            }}
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="切换明暗主题"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-2)',
            }}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-7 space-y-4 md:space-y-5">
          {/* Mobile expandable search bar */}
          {mobileSearchOpen && (
            <div className="md:hidden relative">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--ink-3)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜药品、食材、会员或存放位置…"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border text-sm outline-none"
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
            </div>
          )}

          {/* Top Summary Cards */}
          <section
            aria-label="关键概览"
            className="grid grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <button
              type="button"
              onClick={() => setActiveFilter(activeFilter === 'urgent' ? 'all' : 'urgent')}
              className="text-left rounded-2xl p-3.5 md:p-4 border cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  summary.dueWithin7DaysCount > 0 ? 'var(--danger-bg)' : 'var(--bg-surface)',
                borderColor:
                  summary.dueWithin7DaysCount > 0 ? 'var(--danger-border)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-semibold"
                  style={{
                    color:
                      summary.dueWithin7DaysCount > 0 ? 'var(--danger-ink)' : 'var(--ink-2)',
                  }}
                >
                  7 天内到期
                </span>
                <CalendarClock
                  className="w-4 h-4"
                  style={{
                    color:
                      summary.dueWithin7DaysCount > 0 ? 'var(--danger-ink)' : 'var(--ink-3)',
                  }}
                />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  className="text-2xl md:text-3xl font-bold tabular-nums"
                  style={{
                    color:
                      summary.dueWithin7DaysCount > 0 ? 'var(--danger-ink)' : 'var(--ink-1)',
                  }}
                >
                  {summary.dueWithin7DaysCount}
                </span>
                <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  项{summary.overdueCount > 0 ? `（含 ${summary.overdueCount} 已过期）` : ''}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('subscription')}
              className="text-left rounded-2xl p-3.5 md:p-4 border cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--ink-2)' }}>
                  月均会员花销
                </span>
                <Wallet className="w-4 h-4" style={{ color: 'var(--brand)' }} />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1 flex-wrap">
                <span
                  className="text-2xl md:text-3xl font-bold tabular-nums"
                  style={{ color: 'var(--ink-1)' }}
                >
                  ¥{summary.monthlySubscriptionSpend.toFixed(0)}
                </span>
                <span className="text-xs whitespace-nowrap" style={{ color: 'var(--ink-3)' }}>
                  /月
                </span>
              </div>
              <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                折合全年约 ¥{summary.yearlySubscriptionSpend.toFixed(0)}
              </div>
            </button>

            <div
              className="hidden lg:flex flex-col justify-between rounded-2xl p-4 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--ink-2)' }}>
                  有效托管事项
                </span>
                <Sparkles className="w-4 h-4" style={{ color: 'var(--brand)' }} />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className="text-3xl font-bold tabular-nums"
                    style={{ color: 'var(--ink-1)' }}
                  >
                    {summary.activeCount}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                    条进行中
                  </span>
                </div>
                {summary.autoRenewSoonCount > 0 && (
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                    style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-ink)' }}
                  >
                    {summary.autoRenewSoonCount} 项将自动扣费
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Demo Data Notice Banner */}
          {demoCount > 0 && (
            <div
              className="rounded-xl px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-2)',
              }}
            >
              <span>
                当前列表包含 <strong>{demoCount} 条示例数据</strong>，方便你直接体验倒计时与导出日历效果。
              </span>
              <button
                type="button"
                onClick={handleClearDemo}
                className="font-semibold px-2.5 py-1 rounded-lg cursor-pointer"
                style={{ backgroundColor: 'var(--bg-tint)', color: 'var(--ink-1)' }}
              >
                一键清空示例
              </button>
            </div>
          )}

          {/* Mobile Horizontal Category Pills */}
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

          {/* Toolbar: Heading + Desktop Search + Sort */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-base md:text-lg font-bold truncate" style={{ color: 'var(--ink-1)' }}>
                {currentHeading}
              </h2>
              <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--ink-3)' }}>
                {filteredItems.length} 条
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:block relative w-64">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--ink-3)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索名称、存放位置或备注…"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-1)',
                  }}
                />
              </div>

              <select
                aria-label="排序方式"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-2)',
                }}
              >
                <option value="expiry">按到期最近</option>
                <option value="price">按费用最高</option>
                <option value="updated">按最近修改</option>
              </select>
            </div>
          </div>

          {/* Cards Grid / Empty State */}
          {!hydrated ? (
            <div className="py-16 text-center text-sm" style={{ color: 'var(--ink-3)' }}>
              正在加载本机记录…
            </div>
          ) : filteredItems.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-center space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="text-base font-semibold" style={{ color: 'var(--ink-1)' }}>
                {searchQuery ? '没有找到匹配的记录' : '这里暂时还是空的'}
              </div>
              <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--ink-3)' }}>
                {searchQuery
                  ? '试试换个关键词，或切换回「全部有效提醒」查看。'
                  : '点下方按钮挑一个常用模板（比如鲜牛奶、布洛芬、iCloud 续费或驾照换证），3 秒即可建立第一条提醒。'}
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-1)',
                    }}
                  >
                    清空搜索词
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--brand)', color: 'var(--bg-surface)' }}
                  >
                    <Plus className="w-4 h-4" />
                    用常用模板记一条
                  </button>
                )}
              </div>
            </div>
          ) : (
            <section
              aria-label="提醒卡片列表"
              className="grid grid-cols-1 lg:grid-cols-2 gap-3.5"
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
          backdropFilter: 'blur(12px)',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveFilter('all')}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium cursor-pointer"
          style={{
            color:
              activeFilter !== 'archived' ? 'var(--brand)' : 'var(--ink-3)',
          }}
        >
          <Home className="w-5 h-5 mb-0.5" />
          总览
        </button>

        <button
          type="button"
          onClick={openAddModal}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-semibold cursor-pointer"
          style={{ color: 'var(--brand)' }}
        >
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center -mt-1 mb-0.5"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--bg-surface)' }}
          >
            <Plus className="w-4 h-4" />
          </span>
          快捷记
        </button>

        <button
          type="button"
          onClick={() => setCalendarModalOpen(true)}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium cursor-pointer"
          style={{ color: 'var(--ink-2)' }}
        >
          <CalendarPlus className="w-5 h-5 mb-0.5" />
          导日历
        </button>

        <button
          type="button"
          onClick={() => setBackupModalOpen(true)}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium cursor-pointer"
          style={{ color: 'var(--ink-2)' }}
        >
          <DatabaseBackup className="w-5 h-5 mb-0.5" />
          备份
        </button>
      </nav>

      {/* Modals */}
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
          showToast(`已打包导出 ${count} 条提醒 (.ics)，打开即可写入日历`)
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

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-50 px-4 py-2.5 rounded-xl text-xs font-medium shadow-lg border whitespace-nowrap max-w-[90vw] truncate"
          style={{
            backgroundColor: 'var(--ink-1)',
            borderColor: 'var(--border-strong)',
            color: 'var(--bg-surface)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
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
  count: number;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors"
      style={{
        backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
        color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
      }}
    >
      <span className="flex items-center gap-2.5 min-w-0 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span
        className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md"
        style={{
          backgroundColor: highlight
            ? 'var(--danger-bg)'
            : active
              ? 'var(--bg-surface)'
              : 'var(--bg-tint)',
          color: highlight
            ? 'var(--danger-ink)'
            : active
              ? 'var(--brand-ink)'
              : 'var(--ink-3)',
        }}
      >
        {count}
      </span>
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
      className="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer tabular-nums"
      style={{
        backgroundColor: active ? 'var(--brand)' : 'var(--bg-surface)',
        borderColor: active ? 'var(--brand)' : 'var(--border-subtle)',
        color: active ? 'var(--bg-surface)' : 'var(--ink-2)',
      }}
    >
      {label}
    </button>
  );
}
