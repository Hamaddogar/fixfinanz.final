'use client';
import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IoIosMail } from 'react-icons/io';
import { RiDashboard3Fill, RiContactsBook2Fill } from 'react-icons/ri';
import { FaUser, FaStar, FaListUl, FaKey, FaUsers } from 'react-icons/fa';
import { FaKitMedical } from 'react-icons/fa6';
import { IoSettings } from 'react-icons/io5';
import { IoIosArrowDown, IoIosArrowForward } from 'react-icons/io';
import { BsBank2 } from 'react-icons/bs';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/redux/store';
import { fetchPipelines } from '@/redux/slices/pipelineSlice';
import { AppDispatch } from '@/redux/store';
import { fetchConversations } from '@/redux/slices/messagesSlice';

interface SidebarProps {
  isOpen: boolean;
}

// Normalized roles used for sidebar permissions
// "advisor" groups all advisor-like roles; "admin" groups admin-like roles.
// This lets premium/free/agency advisors see the same nav as financial-advisor,
// and manager/co-admin see the same as admin.
export type NormalizedSidebarRole = 'admin' | 'advisor';

// Helper to normalize any backend role string for sidebar permissions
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

  // Default: treat unknown roles as advisor to avoid hiding everything
  return 'advisor';
};

// Updated interface to include normalized roles for submenu items
interface NavItem {
  icon: React.ReactNode;
  text: string;
  href: string;
  hasSubmenu?: boolean;
  notification?: number;
  submenuItems?: {
    text: string;
    href: string;
    roles?: NormalizedSidebarRole[];
  }[];
  roles?: NormalizedSidebarRole[];
  isDynamicSubmenu?: boolean;
}

interface NavSectionItem {
  icon: React.ReactNode;
  text: string;
  href: string;
  hasSubmenu?: boolean;
  notification?: number;
  submenuItems?: {
    text: string;
    href: string;
    roles?: NormalizedSidebarRole[];
  }[];
  roles?: NormalizedSidebarRole[];
  isDynamicSubmenu?: boolean;
}

const NAV_SECTIONS: {
  CUSTOMER_OVERVIEW: NavSectionItem[];
  EXTRAS: NavSectionItem[];
} = {
  CUSTOMER_OVERVIEW: [
    {
      icon: <RiDashboard3Fill size={18} />,
      text: 'Dashboard',
      href: '/admin',
      roles: ['admin', 'advisor'],
    },
    {
      icon: <FaUser size={18} />,
      text: 'Profil',
      href: '/admin/manage-profile',
      roles: ['admin', 'advisor'],
    },
    {
      icon: <FaUser size={18} />,
      text: 'Neukunden gewinnen',
      href: '/admin/get-new-clients',
      roles: ['admin', 'advisor'],
    },
    {
      icon: <FaKitMedical size={18} />,
      text: 'Consultations',
      href: '/admin/management',
      hasSubmenu: true,
      roles: ['admin', 'advisor'],
      submenuItems: [
        { text: 'Calendar', href: '/admin/calender' },
        { text: 'Signatures', href: '/admin/signatures' },
        { text: 'Event Types', href: '/admin/meeting' },
      ],
    },
    {
      icon: <RiContactsBook2Fill size={18} />,
      text: 'Kunden & Leads',
      href: '/admin/pipelines',
      hasSubmenu: true,
      isDynamicSubmenu: true,
      roles: ['admin', 'advisor'],
      submenuItems: [
        { text: 'Meine Kontakte', href: '/admin/my-contacts' },
        { text: 'Pipeline Übersicht', href: '/admin/overview' },
      ],
    },
    {
      icon: <RiContactsBook2Fill size={18} />,
      text: 'Kundenverträge',
      href: '/admin/contracts',
      hasSubmenu: true,
      roles: ['admin', 'advisor'],
      submenuItems: [
        { text: 'Vertragsübersicht', href: '/admin/advisor-contracts' },
        { text: 'Vertragskategorie', href: '/admin/contract-category' },
      ],
    },
    {
      icon: <FaStar size={18} />,
      text: 'Meine Bewertungen',
      href: '/admin/ratings',
      hasSubmenu: true,
      roles: ['admin', 'advisor'],
      submenuItems: [{ text: 'Alle Bewertungen', href: '/admin/ratings' }],
    },
    {
      icon: <FaListUl size={18} />,
      text: 'Service Kategorien',
      href: '/admin/categories',
      hasSubmenu: true,
      roles: ['admin'],
      submenuItems: [{ text: 'Kategorie', href: '/admin/categories' }],
    },
    {
      icon: <BsBank2 size={18} />,
      text: 'Unternehmen',
      href: '/admin/company',
      hasSubmenu: false,
      roles: ['admin'],
    },
    {
      icon: <FaListUl size={18} />,
      text: 'Support für Finanzberater',
      href: '/admin/support',
      hasSubmenu: true,
      roles: ['admin'],
      submenuItems: [
        { text: 'Support Kategorien', href: '/admin/support-categories' },
        { text: 'Fragen & Antworten', href: '/admin/support-question-answer' },
        { text: 'Willkommensnachricht', href: '/admin/welcome-message' },
      ],
    },
    {
      icon: <FaKey size={18} />,
      text: 'Rollen und Berechtigungen',
      href: '/admin/roles',
      hasSubmenu: false,
      roles: ['admin'],
    },
    {
      icon: <FaUsers size={18} />,
      text: 'Alle Benutzer',
      href: '/admin/users',
      hasSubmenu: false,
      roles: ['admin'],
    },
    {
      icon: <FaUser size={18} />,
      text: 'Lead Pool',
      href: '/admin/lead',
      hasSubmenu: true,
      roles: ['admin'],
      submenuItems: [
        { text: 'Formular erstellen', href: '/admin/forms' },
        { text: 'Leadpool Pipeline', href: '/admin/leadpool-pipeline' },
      ],
    },
    {
      icon: <FaUser size={18} />,
      text: 'Agentur',
      href: '/admin/agency',
      hasSubmenu: true,
      roles: ['admin'],
      submenuItems: [
        { text: 'Agenturberichte', href: '/admin/user-report' },
        { text: 'Agenturberater', href: '/admin/agency-advisor' },
        {
          text: 'Ad Kampagnen Präsentation',
          href: '/admin/ad-campaign-presentation',
        },
        { text: 'Facebook Kampagnen', href: '/admin/active-campaigns' },
        { text: 'Agentur Pipeline', href: '/admin/agency-pipeline' },
        { text: 'HubSpot Co-Admin', href: '/admin/co-admin' },
        { text: 'HubSpot Termin', href: '/admin/co-admin-appoinment' },
        { text: 'Target Offer', href: '/admin/target-offer' },
      ],
    },
  ],
  EXTRAS: [
    {
      icon: <IoSettings size={18} />,
      text: 'Einstellungen',
      href: '/admin/settings',
      roles: ['admin', 'advisor'],
    },
  ],
};

const Sidebar: React.FC<SidebarProps> = ({ isOpen }) => {
  const pathname = usePathname();
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const dispatch = useDispatch<AppDispatch>();
  const { pipelines } = useSelector((state: RootState) => state.pipeline);
  const { conversations } = useSelector((state: RootState) => state.messages);
  const { user } = useSelector((state: RootState) => state.auth);
  const userRole = user?.role || 'financial-advisor';
  const normalizedRole = normalizeRoleForSidebar(userRole);

  // Check email verification status from localStorage and Redux
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(true);

  useEffect(() => {
    // Check email verification from localStorage
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setIsEmailVerified(parsedUser.email_verified !== false);
      } catch (error) {
        console.error('Error parsing user data from localStorage:', error);
        setIsEmailVerified(true); // Default to true if parsing fails
      }
    }

    // Also check from Redux state if available
    if (user?.isEmailVerified !== undefined) {
      setIsEmailVerified(user.isEmailVerified);
    }
  }, [user]);

  useEffect(() => {
    const filteredSections = {
      CUSTOMER_OVERVIEW: NAV_SECTIONS.CUSTOMER_OVERVIEW.filter(
        (item: NavSectionItem) =>
          !item.roles || item.roles.includes(normalizedRole),
      ),
      EXTRAS: NAV_SECTIONS.EXTRAS.filter(
        (item: NavSectionItem) =>
          !item.roles || item.roles.includes(normalizedRole),
      ),
    };

    const allSections = [
      ...filteredSections.CUSTOMER_OVERVIEW,
      ...filteredSections.EXTRAS,
    ];

    const activeParent = allSections.find((item) => {
      if (item.hasSubmenu && item.submenuItems) {
        return item.submenuItems.some(
          (subItem) =>
            pathname === subItem.href ||
            pathname.startsWith(`${subItem.href}/`),
        );
      }
      return false;
    });

    // Set the expanded item to the active parent's href
    if (activeParent) {
      setExpandedItem(activeParent.href);
    }
  }, [pathname, normalizedRole]);

  const isActive = (href: string) => {
    // Only return true for exact match for Dashboard, allow subpath for others
    if (href === '/admin') {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const toggleSubmenu = (href: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setExpandedItem((prev) => (prev === href ? null : href));
  };

  // Updated SubmenuWithAnimation to filter by user role
  const SubmenuWithAnimation = ({
    isExpanded,
    submenuItems,
  }: {
    isExpanded: boolean;
    submenuItems: {
      text: string;
      href: string;
      roles?: ('admin' | 'financial-advisor')[];
    }[];
    parentHref: string;
  }) => {
    const contentRef = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState<string>('0px');

    // Filter submenu items based on user role
    const filteredSubmenuItems = submenuItems.filter((item) => {
      if (item.roles) {
        // Accept both legacy and normalized roles
        return (
          item.roles.includes(normalizedRole as any) ||
          item.roles.includes(userRole as any)
        );
      }
      return true; // Show items without role restrictions
    });

    useEffect(() => {
      if (isExpanded && contentRef.current) {
        const scrollHeight = contentRef.current.scrollHeight;
        if (scrollHeight <= 170) {
          setHeight('auto');
        } else {
          setHeight('170px');
        }
      } else {
        setHeight('0px');
      }
    }, [isExpanded, filteredSubmenuItems]);

    return (
      <div
        style={{
          height: isExpanded ? height : '0px',
          opacity: isExpanded ? 1 : 0,
          overflow: 'hidden',
          transition: 'height 300ms ease-in-out, opacity 300ms ease-in-out',
        }}
      >
        <div
          ref={contentRef}
          className="px-4 py-2 bg-[#49647C] h-full overflow-y-auto"
          style={{
            scrollbarWidth: 'thin',
            scrollbarColor: '#0f4d77 #49647C',
          }}
        >
          {filteredSubmenuItems.map((item, idx) => (
            <Link
              key={idx}
              href={item.href}
              className={`block py-2 text-sm font-semibold transition-colors ${
                isActive(item.href)
                  ? 'text-[#FF8C00] bg-[#0f4d77] pl-2 rounded-l-md'
                  : 'text-white hover:text-[#FF8C00]'
              }`}
            >
              {item.text}
            </Link>
          ))}
        </div>
      </div>
    );
  };

  const SidebarNavItem: React.FC<NavItem> = ({
    icon,
    text,
    href,
    hasSubmenu,
    notification,
    submenuItems,
    roles,
    isDynamicSubmenu,
  }) => {
    // Check if this item should be shown to the current user (using normalized role)
    if (roles && !roles.includes(normalizedRole)) {
      return null;
    }

    // If user is any advisor-role and email is not verified, only show DASHBOARD and PROFIL
    if (normalizedRole === 'advisor' && !isEmailVerified) {
      if (text !== 'Dashboard' && text !== 'Profil') {
        return null;
      }
    }

    // Standard active logic for all nav items
    let active = isActive(href);
    const isExpanded = expandedItem === href;
    const hasActiveChild = submenuItems?.some((item) => isActive(item.href));

    return (
      <div>
        {hasSubmenu ? (
          <div
            onClick={(e) => toggleSubmenu(href, e)}
            className={`flex items-center py-[10px] cursor-pointer text-[0.9rem] font-roboto rounded-md my-1 transition-colors ${
              active || hasActiveChild
                ? 'text-orange-500'
                : 'text-white hover:text-orange-500'
            }`}
          >
            <span>{icon}</span>
            <span className="pl-2 text-sm font-medium">{text}</span>

            {notification && (
              <div className="ml-auto bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">
                {notification}
              </div>
            )}

            {hasSubmenu && (
              <span className="ml-auto">
                <div
                  style={{
                    transform: isExpanded ? 'rotate(0deg)' : 'rotate(0deg)',
                    transition: 'transform 300ms ease-in-out',
                  }}
                >
                  {isExpanded ? (
                    <IoIosArrowDown size={14} />
                  ) : (
                    <IoIosArrowForward size={14} />
                  )}
                </div>
              </span>
            )}
          </div>
        ) : (
          <Link
            href={href}
            className={`flex items-center py-[10px] text-[0.9rem] font-roboto rounded-md my-1 transition-colors ${
              active ? 'text-orange-500' : 'text-white hover:text-orange-500'
            }`}
          >
            <span>{icon}</span>
            <span className="pl-2 text-sm font-medium">{text}</span>

            {notification && (
              <div className="ml-auto bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">
                {notification}
              </div>
            )}
          </Link>
        )}

        {hasSubmenu && (
          <SubmenuWithAnimation
            isExpanded={isExpanded}
            submenuItems={
              isDynamicSubmenu
                ? [
                    ...(submenuItems || []),
                    ...pipelines.map((pipeline) => ({
                      text: pipeline.name,
                      href: `/admin/pipeline?id=${pipeline.id}`,
                    })),
                  ]
                : submenuItems || []
            }
            parentHref={href}
          />
        )}
      </div>
    );
  };

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);

    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load advisor conversations so we can calculate unread message count
  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch]);

  if (!isOpen && isMobile) {
    return null;
  }

  // Filter sections based on user role and email verification
  const filteredNavSections = {
    CUSTOMER_OVERVIEW: NAV_SECTIONS.CUSTOMER_OVERVIEW.filter((item) => {
      // Check role permissions first (using normalized role)
      const hasRolePermission =
        !item.roles || item.roles.includes(normalizedRole);

      // If user is any advisor-role and email is not verified, only show DASHBOARD and PROFIL
      if (normalizedRole === 'advisor' && !isEmailVerified) {
        return (
          hasRolePermission &&
          (item.text === 'DASHBOARD' || item.text === 'PROFIL')
        );
      }

      return hasRolePermission;
    }),
    EXTRAS: NAV_SECTIONS.EXTRAS.filter((item) => {
      // Check role permissions first (using normalized role)
      const hasRolePermission =
        !item.roles || item.roles.includes(normalizedRole);

      // If user is any advisor-role and email is not verified, hide EXTRAS section
      if (normalizedRole === 'advisor' && !isEmailVerified) {
        return false;
      }

      return hasRolePermission;
    }),
  };

  return (
    <aside
      className={`h-full bg-base w-64 fixed left-0 top-0 pt-24 overflow-y-auto z-20 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } transition-transform duration-300 ease-in-out`}
    >
      <div className="px-4 py-4">
        <div className="flex justify-center px-4 w-full items-center">
          <Link
            href="/admin/admin-chat"
            className="bg-white w-full rounded-md px-4 flex items-center justify-center gap-2 py-2 text-[#212529] font-roboto"
          >
            <IoIosMail size={20} />
            <span>Nachrichten</span>
            {(() => {
              const unreadTotal = (conversations || []).reduce(
                (sum, conv: any) => sum + (conv.unread_count || 0),
                0,
              );

              if (!unreadTotal) return null;

              return (
                <span className="bg-red-500 text-white rounded-full min-w-[20px] h-5 flex items-center justify-center text-xs ml-1 px-1">
                  {unreadTotal}
                </span>
              );
            })()}
          </Link>
        </div>
        <div className="pt-4 px-4">
          {filteredNavSections.CUSTOMER_OVERVIEW.map((item, index) => (
            <SidebarNavItem key={`customer-${index}`} {...item} />
          ))}
        </div>

        {filteredNavSections.EXTRAS.length > 0 && (
          <>
            <div className="text-[#ffffffcf] text-[14px] font-bold tracking-wider px-4 pt-8 pb-3 uppercase">
              EXTRAS
            </div>
            <div className="px-4">
              {filteredNavSections.EXTRAS.map((item, index) => (
                <SidebarNavItem key={`extra-${index}`} {...item} />
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
