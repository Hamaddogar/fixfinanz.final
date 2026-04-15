"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, ChevronDown, ChevronUp, type LucideIcon } from "lucide-react"
import { useState, useEffect } from "react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon: LucideIcon
    isActive?: boolean
    items?: {
      title: string
      url: string
    }[]
  }[]
}) {
  const pathname = usePathname()
  const [openItems, setOpenItems] = useState<Set<string>>(
    new Set(items.filter(item => item.isActive).map(item => item.title))
  )

  // Close dropdowns when navigating, but keep open if navigating to a sub-item
  useEffect(() => {
    // Check if the current path matches any sub-item URL
    const shouldKeepOpenItems = new Set<string>()
    
    items.forEach(item => {
      if (item.items) {
        const hasActiveSubItem = item.items.some(subItem => {
          // For URLs with query parameters, do exact match
          if (subItem.url.includes('?')) {
            return pathname === subItem.url
          }
          // For regular URLs, use the original logic
          return pathname === subItem.url || pathname.startsWith(subItem.url + '/')
        })
        if (hasActiveSubItem) {
          shouldKeepOpenItems.add(item.title)
        }
      }
    })
    
    setOpenItems(shouldKeepOpenItems)
  }, [pathname, items])

  const toggleItem = (title: string) => {
    setOpenItems(prev => {
      const isCurrentlyOpen = prev.has(title)
      if (isCurrentlyOpen) {
        // If clicking on an open item, close it
        return new Set()
      } else {
        // If clicking on a closed item, open it and close all others
        return new Set([title])
      }
    })
  }

  return (
    <SidebarGroup>
      <SidebarMenu>
        {items.map((item) => (
          <Collapsible key={item.title} open={openItems.has(item.title)} onOpenChange={() => toggleItem(item.title)}>
            <SidebarMenuItem>
              {item.items?.length ? (
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.title} className="w-full" isActive={item.isActive}>
                    <item.icon />
                    <span>{item.title}</span>
                    {openItems.has(item.title) ? (
                      <ChevronDown className="ml-auto h-4 w-4 transition-transform duration-200" />
                    ) : (
                      <ChevronRight className="ml-auto h-4 w-4 transition-transform duration-200" />
                    )}
                  </SidebarMenuButton>
                </CollapsibleTrigger>
              ) : (
                <Link href={item.url}>
                  <SidebarMenuButton tooltip={item.title} className="w-full" isActive={item.isActive}>
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </Link>
              )}
              {item.items?.length ? (
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {item.items?.map((subItem) => {
                        // For URLs with query parameters, do exact match only
                        const isSubItemActive = subItem.url.includes('?') 
                          ? pathname === subItem.url
                          : pathname === subItem.url || pathname.startsWith(subItem.url + '/')
                        
                        return (
                          <SidebarMenuSubItem key={subItem.title}>
                            <SidebarMenuSubButton asChild isActive={isSubItemActive} className="text-sm">
                              <Link href={subItem.url}>
                                <span>{subItem.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        )
                      })}
                    </SidebarMenuSub>
                  </CollapsibleContent>
              ) : null}
            </SidebarMenuItem>
          </Collapsible>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
