'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { getUnreadCount } from '@/lib/services/notifications'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Package, Warehouse, BarChart3,
  ShoppingCart, FileText, CreditCard, Truck,
  ClipboardList, Users, Settings, Bell, LogOut,
  ChevronDown, ChevronRight, Package2, Map,
  PackageCheck, Boxes, ArrowLeftRight, ClipboardCheck,
  BookOpen, Shield, X, Link2, Inbox, Tag,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { UserRole } from '@/lib/types'

interface NavItem {
  label: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  roles?: UserRole[]
  children?: NavItem[]
  badge?: number
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(n => n[0])
    .join('')
    .toUpperCase()
}

function NavLink({ item, depth = 0, onClose }: { item: NavItem; depth?: number; onClose?: () => void }) {
  const pathname = usePathname()
  const { hasRole } = useAuth()

  if (item.roles && !hasRole(...item.roles)) return null

  const isActive = item.href
    ? pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
    : false
  const hasChildren = item.children && item.children.length > 0

  if (hasChildren) {
    const anyChildActive = item.children!.some(
      c => c.href && (pathname === c.href || pathname.startsWith(c.href))
    )
    const [open, setOpen] = useState(anyChildActive)

    return (
      <div>
        <button
          onClick={() => setOpen(o => !o)}
          className={cn(
            'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-colors',
            anyChildActive
              ? 'bg-primary/8 text-primary font-medium'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60 font-normal'
          )}
        >
          <item.icon className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">{item.label}</span>
          {open || anyChildActive ? (
            <ChevronDown className="w-3.5 h-3.5 opacity-50" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 opacity-50" />
          )}
        </button>
        {(open || anyChildActive) && (
          <div className="ml-3.5 mt-0.5 pl-3 border-l border-border space-y-0.5">
            {item.children!.map(child => (
              <NavLink key={child.label} item={child} depth={depth + 1} onClose={onClose} />
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <Link
      href={item.href!}
      onClick={onClose}
      className={cn(
        'flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm transition-colors',
        isActive
          ? 'bg-primary/8 text-primary font-medium'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted/60 font-normal'
      )}
    >
      <item.icon className="w-4 h-4 shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge ? (
        <Badge variant="destructive" className="h-4 min-w-4 px-1 text-[10px] rounded-sm">
          {item.badge}
        </Badge>
      ) : null}
    </Link>
  )
}

function NavSection({
  label,
  children,
  roles,
}: {
  label?: string
  children: React.ReactNode
  roles?: UserRole[]
}) {
  const { hasRole } = useAuth()
  if (roles && !hasRole(...roles)) return null
  return (
    <div className="space-y-0.5">
      {label && (
        <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 select-none">
          {label}
        </p>
      )}
      {children}
    </div>
  )
}

export function AppSidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen?: boolean
  onMobileClose?: () => void
}) {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [unreadCount, setUnreadCount] = useState(0)
  const pathname = usePathname()

  useEffect(() => {
    if (user) {
      getUnreadCount(user.id)
        .then(setUnreadCount)
        .catch(() => {})
    }
  }, [user, pathname])

  function handleLogout() {
    logout()
    onMobileClose?.()
    router.push('/login')
  }

  const masterDataItem: NavItem = {
    label: 'Master Data',
    icon: BookOpen,
    roles: ['admin', 'sub-admin', 'accountant'],
    children: [
      { label: 'Brands', href: '/master/brands', icon: Package2 },
      { label: 'Products', href: '/master/products', icon: Package },
      { label: 'Variants / SKUs', href: '/master/variants', icon: Boxes },
      { label: 'Categories', href: '/master/categories', icon: Tag },
      { label: 'Vendors', href: '/master/vendors', icon: Truck },
      { label: 'Clients', href: '/master/clients', icon: Users },
    ],
  }

  const inventoryItem: NavItem = {
    label: 'Inventory',
    icon: Warehouse,
    roles: ['admin', 'sub-admin', 'floor-manager', 'accountant'],
    children: [
      { label: 'Stock View', href: '/inventory', icon: Boxes, roles: ['admin', 'sub-admin', 'floor-manager', 'accountant'] },
      { label: 'Purchases & GRN', href: '/inventory/purchases', icon: PackageCheck, roles: ['admin', 'sub-admin', 'floor-manager'] },
      { label: 'Transfers', href: '/inventory/transfers', icon: ArrowLeftRight, roles: ['admin', 'sub-admin', 'floor-manager'] },
      { label: 'Adjustments', href: '/inventory/adjustments', icon: ClipboardCheck, roles: ['admin', 'sub-admin', 'floor-manager'] },
    ],
  }

  const reportsItem: NavItem = {
    label: 'Reports',
    icon: BarChart3,
    roles: ['admin', 'sub-admin', 'accountant'],
    children: [
      { label: 'Sales', href: '/reports/sales', icon: BarChart3, roles: ['admin', 'sub-admin', 'accountant'] },
      { label: 'Stock', href: '/reports/stock', icon: Boxes, roles: ['admin', 'sub-admin', 'accountant'] },
      { label: 'Margins', href: '/reports/margins', icon: BarChart3, roles: ['admin'] },
      { label: 'Accountant View', href: '/reports/accountant', icon: BookOpen, roles: ['admin', 'accountant'] },
    ],
  }

  const sidebarContent = (
    <aside
      className={cn(
        'fixed left-0 top-0 h-full z-50 w-60',
        'md:relative md:z-auto md:w-56 md:translate-x-0',
        'shrink-0 flex flex-col border-r border-border bg-background',
        'transition-transform duration-200 ease-in-out',
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      )}
    >
      {/* Brand header */}
      <div className="flex items-center gap-2.5 px-4 h-14 border-b border-border shrink-0">
        <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-border bg-muted">
          <img src="/logo.jpg" alt="Royal Nutrition" className="w-full h-full object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate leading-tight">Royal Nutrition</p>
          <p className="text-[10px] text-muted-foreground/70 truncate leading-tight capitalize">
            {user?.role.replace(/-/g, ' ')}
          </p>
        </div>
        <button
          onClick={onMobileClose}
          className="md:hidden p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {/* Top-level */}
        <NavSection>
          <NavLink item={{ label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }} onClose={onMobileClose} />
        </NavSection>

        {/* Master Data */}
        <NavSection label="Master Data" roles={['admin', 'sub-admin', 'accountant']}>
          <NavLink item={masterDataItem} onClose={onMobileClose} />
        </NavSection>

        {/* Operations */}
        <NavSection label="Operations">
          <NavLink
            item={{ label: 'Warehouse', href: '/warehouse', icon: Map, roles: ['admin', 'sub-admin', 'floor-manager'] }}
            onClose={onMobileClose}
          />
          <NavLink item={inventoryItem} onClose={onMobileClose} />
          <NavLink
            item={{ label: 'Catalog Links', href: '/catalog-links', icon: Link2, roles: ['admin', 'sub-admin'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Enquiries', href: '/enquiries', icon: Inbox, roles: ['admin', 'sub-admin'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Orders', href: '/orders', icon: ShoppingCart, roles: ['admin', 'sub-admin', 'accountant'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Estimates', href: '/estimates', icon: FileText, roles: ['admin', 'sub-admin'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Payments', href: '/payments', icon: CreditCard, roles: ['admin', 'sub-admin', 'accountant'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Picking & Packing', href: '/picking', icon: ClipboardList, roles: ['admin', 'sub-admin', 'floor-manager'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Dispatch', href: '/dispatch', icon: Truck, roles: ['admin', 'sub-admin', 'delivery-manager', 'delivery-team'] }}
            onClose={onMobileClose}
          />
        </NavSection>

        {/* Reports */}
        <NavSection label="Reports" roles={['admin', 'sub-admin', 'accountant']}>
          <NavLink item={reportsItem} onClose={onMobileClose} />
        </NavSection>

        {/* Admin */}
        <NavSection label="Admin" roles={['admin', 'sub-admin']}>
          <NavLink
            item={{ label: 'Users', href: '/users', icon: Users, roles: ['admin', 'sub-admin'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Audit Log', href: '/audit', icon: Shield, roles: ['admin', 'sub-admin'] }}
            onClose={onMobileClose}
          />
          <NavLink
            item={{ label: 'Settings', href: '/settings', icon: Settings, roles: ['admin'] }}
            onClose={onMobileClose}
          />
        </NavSection>
      </nav>

      {/* Footer */}
      <div className="border-t border-border shrink-0">
        {/* Notifications */}
        <div className="px-2.5 pt-2">
          <Link
            href="/notifications"
            onClick={onMobileClose}
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span className="flex-1">Notifications</span>
            {unreadCount > 0 && (
              <Badge variant="destructive" className="h-4 min-w-4 px-1 text-[10px] rounded-sm">
                {unreadCount}
              </Badge>
            )}
          </Link>
        </div>

        {/* User row */}
        <div className="px-2.5 py-2.5 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] font-semibold shrink-0 select-none">
            {user?.name ? getInitials(user.name) : '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium truncate leading-tight">{user?.name}</p>
            <p className="text-[10px] text-muted-foreground truncate leading-tight font-mono">
              {user?.userCode}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors shrink-0"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  )

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={onMobileClose}
        />
      )}
      {sidebarContent}
    </>
  )
}
