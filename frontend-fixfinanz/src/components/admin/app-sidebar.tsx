'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useSelector, useDispatch } from 'react-redux';
import {
  LayoutDashboard,
  User,
  Settings,
  HelpCircle,
  MessageSquare,
  Star,
  List,
  Users,
  Building2,
  FileText,
  Calendar,
  Mail,
  MapPin,
  Briefcase,
  Command,
  LifeBuoy,
  Send,
  Frame,
  PieChart,
  Map,
} from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { NavMain } from '@/components/admin/sidebar/nav-main';
import { NavSecondary } from '@/components/admin/sidebar/nav-secondary';
import { NavUser } from '@/components/admin/sidebar/nav-user';
import { RootState, AppDispatch } from '@/redux/store';
import { fetchConversations } from '@/redux/slices/messagesSlice';
import { fetchPipelines } from '@/redux/slices/pipelineSlice';

export type NormalizedSidebarRole = 'admin' | 'advisor';

const normalizeRoleForSidebar = (role?: string): NormalizedSidebarRole => {
  if (!role) return 'advisor';

  const advisorRoles = [
    'financial-advisor',
    'premium-financial-advisor',
    'free-financial-advisor',
    'agency-financial-advisor',
  ];

  const adminLikeRoles = ['admin', 'co-admin', 'manager'];

  if (advisorRoles.includes(role)) return 'advisor';
  if (adminLikeRoles.includes(role)) return 'admin';

  return 'advisor';
};

export function AppSidebar() {
  const pathname = usePathname();
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const { conversations } = useSelector((state: RootState) => state.messages);
  const { pipelines } = useSelector((state: RootState) => state.pipeline);

  const normalizedRole = normalizeRoleForSidebar(user?.role);
  const isEmailVerified = user?.isEmailVerified ?? false;

  React.useEffect(() => {
    if (user) {
      dispatch(fetchConversations());
      dispatch(fetchPipelines());
    }
  }, [user, dispatch]);

  const unreadCount = React.useMemo(() => {
    return conversations.filter(
      (conv) => conv.unread_count && conv.unread_count > 0,
    ).length;
  }, [conversations]);

  const isActive = (href: string) => {
    if (href === '/admin') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  const shouldShowMenuItem = (
    roles?: NormalizedSidebarRole[],
    requiresEmailVerification?: boolean,
  ) => {
    if (roles && !roles.includes(normalizedRole)) return false;
    if (requiresEmailVerification && !isEmailVerified) return false;
    return true;
  };

  // Data for sidebar-08 style navigation
  const navMain = [
    {
      title: 'Dashboard',
      url: '/admin',
      icon: LayoutDashboard,
      isActive: pathname === '/admin',
    },
    {
      title: 'Nachrichten',
      url: '/admin/admin-chat',
      icon: MessageSquare,
      isActive: isActive('/admin/admin-chat'),
      badge: unreadCount > 0 ? unreadCount.toString() : undefined,
    },
    {
      title: 'Profil',
      url: '/admin/manage-profile',
      icon: User,
      isActive: isActive('/admin/manage-profile'),
    },
    {
      title: 'Mein Marketing',
      url: '/admin/get-new-clients',
      icon: Users,
      isActive: isActive('/admin/get-new-clients'),
    },
    {
      title: "Beratungen",
      url: "#",
      icon: Briefcase,
      isActive:
        isActive('/admin/calender') ||
        isActive('/admin/signatures') ||
        isActive('/admin/meeting'),
      items: [
        { title: "Kalender", url: "/admin/calender" },
        { title: "Signaturen", url: "/admin/signatures" },
        { title: "Ereignistypen", url: "/admin/meeting" },
      ],
    },
    {
      title: 'Kunden & Leads',
      url: '#',
      icon: Users,
      isActive:
        isActive('/admin/my-contacts') ||
        isActive('/admin/overview') ||
        isActive('/admin/pipelines'),
      items: [
        { title: 'Meine Kontakte', url: '/admin/my-contacts' },
        { title: 'Pipeline Übersicht', url: '/admin/overview' },
        // TODO: Uncomment if detailed pipeline navigation is needed later
        // ...pipelines.map((pipeline) => ({
        //   title: pipeline.name,
        //   url: `/admin/pipeline?id=${pipeline.id}`,
        // })),
      ],
    },
    {
      title: 'Kundenverträge',
      url: '#',
      icon: FileText,
      isActive:
        isActive('/admin/advisor-contracts') ||
        isActive('/admin/contract-category'),
      items: [
        { title: 'Vertragsübersicht', url: '/admin/advisor-contracts' },
        ...(normalizedRole === 'admin'
          ? [{ title: 'Vertragskategorie', url: '/admin/contract-category' }]
          : []),
      ],
    },
    {
      title: 'Meine Bewertungen',
      url: '/admin/ratings',
      icon: Star,
      isActive: isActive('/admin/ratings'),
    },
    ...(normalizedRole === 'admin'
      ? [
          {
            title: 'Service Kategorien',
            url: '#',
            icon: List,
            isActive: isActive('/admin/categories'),
            items: [{ title: 'Kategorie', url: '/admin/categories' }],
          },
          {
            title: 'Unternehmen',
            url: '/admin/company',
            icon: Building2,
            isActive: isActive('/admin/company'),
          },
          {
            title: 'Support für Finanzberater',
            url: '#',
            icon: HelpCircle,
            isActive:
              isActive('/admin/support-categories') ||
              isActive('/admin/support-question-answer') ||
              isActive('/admin/welcome-message'),
            items: [
              { title: 'Support Kategorien', url: '/admin/support-categories' },
              {
                title: 'Fragen & Antworten',
                url: '/admin/support-question-answer',
              },
              { title: 'Willkommensnachricht', url: '/admin/welcome-message' },
            ],
          },
          {
            title: 'Rollen und Berechtigungen',
            url: '/admin/roles',
            icon: Settings,
            isActive: isActive('/admin/roles'),
          },
          {
            title: 'Alle Benutzer',
            url: '/admin/users',
            icon: Users,
            isActive: isActive('/admin/users'),
          },
          {
            title: 'Lead Pool',
            url: '#',
            icon: Users,
            isActive:
              isActive('/admin/forms') || isActive('/admin/leadpool-pipeline'),
            items: [
              { title: 'Formular erstellen', url: '/admin/forms' },
              { title: 'Leadpool Pipeline', url: '/admin/leadpool-pipeline' },
            ],
          },
          {
            title: 'Agentur',
            url: '#',
            icon: Building2,
            isActive:
              isActive('/admin/user-report') ||
              isActive('/admin/agency-advisor') ||
              isActive('/admin/ad-campaign-presentation') ||
              isActive('/admin/active-campaigns') ||
              isActive('/admin/agency-pipeline') ||
              isActive('/admin/co-admin') ||
              isActive('/admin/target-offer'),

            items: [
              { title: 'Agenturberichte', url: '/admin/user-report' },
              { title: 'Agenturberater', url: '/admin/agency-advisor' },
              {
                title: 'Ad Kampagnen Präsentation',
                url: '/admin/ad-campaign-presentation',
              },
              { title: 'Facebook Kampagnen', url: '/admin/active-campaigns' },
              { title: 'Agentur Pipeline', url: '/admin/agency-pipeline' },
              { title: 'HubSpot Co-Admin', url: '/admin/co-admin' },
              { title: 'HubSpot Termin', url: '/admin/co-admin-appoinment' },
              { title: 'Target Offer', url: '/admin/target-offer' },
            ],
          },
        ]
      : []),
  ];

  const navSecondary = [
    {
      title: 'Einstellungen',
      url: '/admin/settings',
      icon: Settings,
    },
    {
      title: 'Support',
      url: '/admin/support',
      icon: LifeBuoy,
    },
    {
      title: 'Feedback',
      url: '/admin/feedback',
      icon: Send,
    },
  ];

  const userData = {
    name:
      user?.first_name && user?.last_name
        ? `${user.first_name} ${user.last_name}`
        : user?.email || 'User',
    email: user?.email || 'user@example.com',
    avatar: '/avatars/shadcn.jpg',
  };

  return (
    <Sidebar variant="sidebar" collapsible="offcanvas">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <div className="flex items-center justify-center">
                  <img
                    src="/logo-blau.png"
                    alt="Fixfinanz Logo"
                    className="h-12 w-auto max-w-[220px]"
                  />
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} />
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>{/* User menu moved to header */}</SidebarFooter>
    </Sidebar>
  );
}
