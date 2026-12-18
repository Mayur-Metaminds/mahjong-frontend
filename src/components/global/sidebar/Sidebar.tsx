import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from "framer-motion";
import {
  BrandMark,
  useSplashLogoTransition,
} from "@/components/SplashTransition";
import './Sidebar.css';

import {
  // ChevronDown,
  ChevronLeft,
  ChevronRight,
  // ChevronUp,
  Plus,
  UtensilsCrossed,
} from 'lucide-react';
import {
  filterNavigationByPermission,
  SIDEBAR_NAVIGATION,
  type NavItem,
  type NavSection,
  type PermissionChecker,
} from '@/config/navigation';
import { PageEntrance, SlideUpItem } from '@/components/animation/PageEntrance';

export interface SidebarUser {
  name: string;
  role: string;
  initials: string;
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  navigation?: NavSection[];
  canAccess?: PermissionChecker;
  user?: SidebarUser;
  onQuickAction?: () => void;
  quickActionLabel?: string;
  onFoodOrderAction?: () => void;
}

const DEFAULT_USER: SidebarUser = {
  name: 'Store Manager',
  role: 'Org Admin',
  initials: 'SM',
};



// function SidebarDivider() {
//   return (
//     <div
//       className="my-3 h-2 w-full opacity-80"
//       style={{
//         background:
//           'radial-gradient(circle at center, var(--sidebar-divider) 0%, transparent 80%)',
//       }}
//     />
//   );
// }

function SidebarDivider({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div
      className={`mx-auto my-3 h-px opacity-80 ${
        collapsed ? 'w-0' : 'w-full'
      }`}
      style={{
        background:
          'linear-gradient(90deg, transparent 0%, var(--sidebar-divider) 50%, transparent 100%)',
      }}
    />
  );
}


export function Sidebar({
  collapsed,
  onToggleCollapse,
  navigation = SIDEBAR_NAVIGATION,
  canAccess,
  user = DEFAULT_USER,
  onQuickAction,
  quickActionLabel = 'New Booking',
  onFoodOrderAction,
}: SidebarProps) {
  const { pathname } = useLocation();
  const { logoTargetRef, phase } = useSplashLogoTransition();
  const sections = filterNavigationByPermission(navigation, canAccess);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    dashboard: true,
  });
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isParentActive = (item: NavItem) => {
    if (item.to) {
      return item.end ? pathname === item.to : pathname.startsWith(item.to);
    }
    return item.children?.some((child) =>
      child.end ? pathname === child.to : pathname.startsWith(child.to),
    );
  };

  return (
    <div
  style={{
    width: collapsed
      ? 'var(--sidebar-collapsed-width)'
      : 'var(--sidebar-width)',
  }}
  className="sidebar-theme relative z-[999] flex h-[calc(100dvh-1.5rem)] min-h-0 shrink-0 flex-col overflow-visible transition-[width] duration-300 ease-in-out"
  // className="relative z-30 flex h-[calc(100vh-1.5rem)] shrink-0 flex-col transition-[width] duration-300 ease-in-out"
>  {/* Brand Logo - Outside the aside border */}
  {/* <div
    className={`flex h-16 shrink-0 items-center px-4 bg border bg-amber-100 border-slate-400 mb-2 rounded-xl ${
      collapsed ? 'justify-center' : ''
    }`}
  > */}
  {/* Previous logo header retained: h-16 with px-4 and centered logo when collapsed. */}
  <div
  className={`glass-card mb-2 card-gradient-one sidebar-brand-header flex h-12 shrink-0 items-center gap-2.5 px-2.5 transition-opacity duration-150 ${
    collapsed ? 'justify-between w-[117%] ' : ''
  } ${phase === 'complete' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
>

    <motion.div
      ref={logoTargetRef}
      initial={false}
      animate={{
        opacity: phase === 'complete' ? 1 : 0,
      }}
      transition={{ duration: 0.15 }}
      // className="sidebar-brand-mark flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
    >
      <BrandMark />
    </motion.div>
    {!collapsed && (
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
          {user.name}
        </p>
        <p className="truncate text-[10px] text-[var(--text-muted)]">
          {user.role}
        </p>
      </div>
    )}
    <button
      type="button"
      onClick={onToggleCollapse}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className="sidebar-collapse-control flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--sidebar-active-bg)]"
    >
      {collapsed ? (
        <ChevronRight className="h-3.5 w-3.5" />
      ) : (
        <ChevronLeft className="h-3.5 w-3.5" />
      )}
    </button>
  </div>
    {/* <aside
      style={{
        width: collapsed
          ? 'var(--sidebar-collapsed-width)'
          : 'var(--sidebar-width)',
        backgroundColor: 'var(--sidebar-bg)',
        borderColor: 'var(--sidebar-border)',
        boxShadow: 'var(--shadow-sidebar)',
      }}
      className="relative z-30 flex h-[calc(100vh-1.5rem)] shrink-0 flex-col rounded-[var(--radius-sidebar)] border-[0.5px] px-4 py-5 backdrop-blur-2xl transition-[width] duration-300 ease-in-out select-none"
    > */}
    <PageEntrance
  replayOnRouteChange={false}
  className="flex min-h-0 flex-1"
>
  <SlideUpItem className="flex min-h-0 flex-1">
    <aside
  style={{
    // backgroundColor: 'var(--sidebar-bg)',
    // borderColor: 'var(--sidebar-border)',
    // boxShadow: 'var(--shadow-sidebar)',
  }}
  className="glass-card z-40 card-gradient-one relative flex min-h-0 flex-1 flex-col overflow-visible border-[0.5px] px-4 py-5 backdrop-blur-2xl select-none"
>
      {/* Previous floating collapse control retained as the header control above:
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--sidebar-border)',
        }}
        className="absolute top-12 -right-3 z-40 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border text-[var(--text-secondary)] shadow-sm transition-colors hover:text-[var(--text-primary)]"
      >
        {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
      </button>
      */}

      {/* User / Tenant Profile Header */}
      {/* <div
        className={`flex items-center gap-3 px-1 ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <div
          style={{ borderColor: 'var(--sidebar-border)' }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-[var(--color-primary-soft)] text-sm font-semibold text-[var(--color-primary)]"
        >
          {user.initials}
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium tracking-[0.4px] text-[var(--text-muted)] uppercase">
              {user.role}
            </p>
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {user.name}
            </p>
          </div>
        )}
      </div> */}
            {/* User / Tenant Profile Header */}

{/* Brand Logo - Always at the top of the sidebar */}
{/* <div className="mb-4 flex items-center gap-3 px-1">
  <motion.div
    ref={logoTargetRef}
    initial={false}
    animate={{
      opacity: phase === "complete" ? 1 : 0,
    }}
    transition={{ duration: 0.15 }}
    style={{
      borderColor: "var(--sidebar-border)",
    }}
    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-900 text-white shadow-sm"
  >
    <BrandMark />
  </motion.div>
</div> */}

{/* User / Tenant Profile Header */}
<div
  className={`sidebar-user-profile flex items-center gap-3 px-1 ${
    collapsed ? "justify-center" : ""
  }`}
>
  {/* Restore SM User Avatar */}
  <div
    style={{
      borderColor: "var(--sidebar-border)",
    }}
    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-[var(--color-primary-soft)] text-sm font-semibold text-[var(--color-primary)]"
  >
    {user.initials}
  </div>

  {!collapsed && (
    <div className="min-w-0">
      <p className="truncate text-[11px] font-medium tracking-[0.4px] text-[var(--text-muted)] uppercase">
        {user.role}
      </p>

      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
        {user.name}
      </p>
    </div>
  )}
</div>

      <SidebarDivider />

      {/* Scrollable Navigation Sections */}
      {/* <nav
        className={`flex-1 space-y-5 pb-2 ${
          collapsed
            ? 'overflow-visible pr-0.5'
             : 'sidebar-scroll -mx-2.5 overflow-y-auto overflow-x-hidden px-4'
        }`}
      > */}
      <nav
  className={`min-h-0 flex-1 space-y-5 overscroll-contain pb-2 ${
    collapsed
      ? 'overflow-visible pr-0.5'
      : 'sidebar-scroll -mx-2.5 overflow-x-hidden overflow-y-auto px-4'
  }`}
>
  {sections.map((section) => (
    <div key={section.id} className="space-y-1.5">
      {collapsed && section.id !== 'main' ? (
        <SidebarDivider />
      ) : (
        <p
          className={`text-[11px] font-medium tracking-[0.4px] text-[var(--text-muted)] uppercase ${
            collapsed ? 'text-center' : 'px-3'
          }`}
        >
          {section.id === 'management' ? 'Apps' : section.title}
        </p>
      )}

      <div className="space-y-1">
        {section.items.map((item) => {
          const Icon = item.icon;
          const active = isParentActive(item);
          const hasChildren = Boolean(item.children?.length);
          const isExpanded = Boolean(expandedGroups[item.id]);

          if (!hasChildren && item.to) {
  return (
    <div
      key={item.id}
      className="relative"
      onMouseEnter={() => collapsed && setHoveredGroupId(item.id)}
      onMouseLeave={() => collapsed && setHoveredGroupId(null)}
    >
      <NavLink
        to={item.to}
        end={item.end}
        style={({ isActive }) =>
          isActive
            ? {
                backgroundColor: 'var(--sidebar-active-bg)',
                borderColor: 'var(--sidebar-active-border)',
              }
            : undefined
        }
        className={({ isActive }) =>
          `relative flex items-center gap-3.5 overflow-hidden rounded-[12px] border-[0.5px] px-3.5 py-3 text-sm font-medium transition-all focus-visible:ring-1 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none ${
            collapsed ? 'justify-center px-0' : ''
          } ${
            isActive
              ? 'text-[var(--text-primary)] shadow-sm'
              : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--sidebar-active-bg)] hover:text-[var(--text-primary)]'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-60 blur-xl"
                style={{
                  background:
                    'radial-gradient(circle at 30% 50%, var(--sidebar-glow), transparent 70%)',
                }}
              />
            )}
            <Icon className="relative z-10 h-5 w-5 shrink-0" />
            {!collapsed && (
              <span className="relative z-10 truncate">{item.label}</span>
            )}
          </>
        )}
      </NavLink>

      {/* Collapsed State: Styled Card Tooltip for Single Items */}
      {collapsed && hoveredGroupId === item.id && (
        <div className="pointer-events-none absolute top-1/2 left-full z-[999] -translate-y-1/2 pl-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-card) 92%, transparent)',
            }}
            className="glass-card card-gradient-one rounded-[10px] border border-[#2c1440] px-3 py-2 text-xs font-medium whitespace-nowrap text-[var(--text-primary)] shadow-[var(--shadow-sidebar)]"
          >
            {item.label}
          </div>
        </div>
      )}
    </div>
  );
}


          // Expandable Parent Item (inline tree when open, floating popover when collapsed)
          return (
            <div
              key={item.id}
              className="relative"
              onMouseEnter={() => collapsed && setHoveredGroupId(item.id)}
              onMouseLeave={() => collapsed && setHoveredGroupId(null)}
            >
              <button
                type="button"
                onClick={() => toggleGroup(item.id)}
                aria-expanded={isExpanded}
                data-active={active}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--sidebar-active-bg)',
                        borderColor: 'var(--sidebar-active-border)',
                      }
                    : undefined
                }
                className={`relative flex w-full cursor-pointer items-center gap-3.5 overflow-hidden rounded-[12px] border-[0.5px] px-3.5 py-3 text-sm font-medium transition-all ${
                  collapsed ? 'justify-center px-0' : 'justify-start'
                } ${
                  active
                    ? 'border-[var(--sidebar-active-border)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--sidebar-active-bg)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-60 blur-xl"
                    style={{
                      background:
                        'radial-gradient(circle at 30% 50%, var(--sidebar-glow), transparent 70%)',
                    }}
                  />
                )}
                <span className="sidebar-parent-label relative z-10 flex items-center gap-3.5">
                  {!collapsed && (
                    <ChevronRight
                      className={`sidebar-tree-caret shrink-0 transition-transform ${
                        isExpanded ? 'rotate-90' : ''
                      }`}
                    />
                  )}
                  <Icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </span>
              </button>

              {/* Open State: Inline Tree Submenu */}
              {!collapsed && isExpanded && item.children && (
                <div className="relative mt-1 ml-6 space-y-1 pl-4">
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: 'var(--sidebar-tree-line)' }}
                    className="sidebar-submenu-guide absolute top-0 bottom-3 left-0 w-px"
                  />
                  {item.children.map((child) => (
                    <div key={child.id} className="relative">
                      <span
                        aria-hidden="true"
                        style={{ borderColor: 'var(--sidebar-tree-line)' }}
                        className="sidebar-submenu-branch absolute top-1/2 -left-4 h-3 w-3.5 -translate-y-full rounded-bl-md border-b border-l"
                      />
                      <NavLink
                        to={child.to}
                        end={child.end}
                        style={({ isActive }) =>
                          isActive
                            ? {
                                backgroundColor: 'var(--sidebar-active-bg)',
                                borderColor: 'var(--sidebar-active-border)',
                              }
                            : undefined
                        }
                        className={({ isActive }) =>
                          `relative flex items-center overflow-hidden rounded-[10px] border-[0.5px] px-3 py-2 text-xs font-medium transition-colors ${
                            isActive
                              ? 'text-[var(--text-primary)]'
                              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`
                        }
                      >
                        {child.label}
                      </NavLink>
                    </div>
                  ))}
                </div>
              )}

              {/* Collapsed State: Floating Submenu Popover */}
              {/* {collapsed && hoveredGroupId === item.id && item.children && (
                <div className="absolute top-0 left-full z-[999] pl-3">
                  <div
                    style={{

                      borderColor: 'var(--sidebar-border)',
                      boxShadow: 'var(--shadow-sidebar)',
                    }}
                    className="w-44 rounded-2xl border-[0.5px] p-2.5 backdrop-blur-2xl bg-[var(--sidebar)]"
                  >
                    <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">
                      {item.label}
                    </p>
                    <div className="space-y-1">
                      {item.children.map((child) => (
                        <NavLink
                          key={child.id}
                          to={child.to}
                          end={child.end}
                          onClick={() => setHoveredGroupId(null)}
                          style={({ isActive }) =>
                            isActive
                              ? {
                                  backgroundColor: 'var(--sidebar-active-bg)',
                                  borderColor: 'var(--sidebar-active-border)',
                                }
                              : undefined
                          }
                          className={({ isActive }) =>
                            `block rounded-[10px] border-[0.5px] px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--sidebar-active-bg)] ${
                              isActive
                                ? 'text-[var(--text-primary)]'
                                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`
                          }
                        >
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                </div>
              )} */}
              {/* Collapsed State: Floating Submenu Popover */}
{collapsed && hoveredGroupId === item.id && item.children && (
  <div className="absolute top-0 left-full z-[999] pl-3">
<div
  style={{
    backgroundColor: 'var(--sidebar-bg)',
  }}
  className="glass-card card-gradient-one w-44 rounded-2xl border border-[#2c1440] p-2.5 shadow-[var(--shadow-sidebar)]"
>      <p className="mb-1.5 px-3 text-[11px] font-bold tracking-wide text-[var(--color-accent)] uppercase">
        {item.label}
      </p>
      <div className="space-y-1">
        {item.children.map((child) => (
          <NavLink
            key={child.id}
            to={child.to}
            end={child.end}
            onClick={() => setHoveredGroupId(null)}
            style={({ isActive }) =>
              isActive
                ? {
                    backgroundColor: 'var(--sidebar-active-bg)',
                    borderColor: 'var(--sidebar-active-border)',
                  }
                : undefined
            }
            className={({ isActive }) =>
              `block rounded-[10px] border-[0.5px] px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--sidebar-active-bg)] ${
                isActive
                  ? 'text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            {child.label}
          </NavLink>
        ))}
      </div>
    </div>
  </div>
)}

            </div>
          );
        })}
      </div>
    </div>
  ))}
</nav>


      {/* Bottom Quick Action / Promo Block */}
      <div className="sidebar-quick-action mt-4 shrink-0 pt-2">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onQuickAction}
              title={quickActionLabel}
              aria-label={quickActionLabel}
              style={{
                backgroundImage:
                  'linear-gradient(135deg, var(--sidebar-cta-from), var(--sidebar-cta-to))',
                boxShadow: 'var(--sidebar-cta-shadow)',
              }}
              className="mx-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-[12px] text-white transition-transform hover:scale-105"
            >
              <Plus className="h-5 w-5" />
            </button>
            {onFoodOrderAction && (
              <button
                type="button"
                onClick={onFoodOrderAction}
                title="Food Order"
                aria-label="Food Order"
                className="mx-auto flex h-10 w-12 cursor-pointer items-center justify-center rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                <UtensilsCrossed className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <div
            className="glass-card card-gradient sidebar-quick-action-card rounded-[20px] border-[0.5px] p-4 text-center"
          >
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Let&apos;s start!
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Creating or managing table bookings couldn&apos;t be easier
            </p>
            <button
              type="button"
              onClick={onQuickAction}
              style={{
                backgroundImage:
                  'linear-gradient(90deg, var(--sidebar-cta-from), var(--sidebar-cta-to))',
                boxShadow: 'var(--sidebar-cta-shadow)',
              }}
              className="mt-3.5 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[12px] text-sm font-semibold text-white transition-opacity hover:opacity-95"
            >
              <Plus className="h-4 w-4" />
              {quickActionLabel}
            </button>
            {onFoodOrderAction && (
              <>
                <div
                  className="my-3 h-px w-full opacity-80"
                  style={{
                    background:
                      'radial-gradient(circle at center, var(--sidebar-divider) 0%, transparent 80%)',
                  }}
                />
                <button
                  type="button"
                  onClick={onFoodOrderAction}
                  className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  <UtensilsCrossed className="h-4 w-4" />
                  Food Order
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
    </SlideUpItem>
    </PageEntrance>
    </div>
  );
}
