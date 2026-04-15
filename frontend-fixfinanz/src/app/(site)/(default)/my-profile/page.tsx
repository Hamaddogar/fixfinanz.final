"use client";

import React, { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import ProfileDataTab from "@/components/customer/profile/ProfileDataTab";
import MyProfessionTab from "@/components/customer/profile/MyProfessionTab";
import SecurityTab from "@/components/customer/profile/SecurityTab";

type TabValue = "profile-data" | "my-profession" | "security";

export default function MyProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const value = useMemo<TabValue>(() => {
    const tab = (searchParams.get("tab") || "profile-data") as TabValue;
    if (tab === "my-profession" || tab === "security") return tab;
    return "profile-data";
  }, [searchParams]);

  const setTab = (tab: string) => {
    const next = tab === "my-profession" || tab === "security" ? tab : "profile-data";
    router.replace(`/my-profile?tab=${next}`);
  };

  return (
    <div className="w-full space-y-6">
      <Tabs value={value} onValueChange={setTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile-data">Profildaten</TabsTrigger>
          <TabsTrigger value="my-profession">Beruf</TabsTrigger>
          <TabsTrigger value="security">Sicherheit</TabsTrigger>
        </TabsList>

        {/*
        <div className="mt-6 rounded-lg border bg-card p-5">
          <h1 className="text-xl md:text-2xl font-semibold text-secondary font-roboto">My Profile</h1>
          <p className="mt-1 text-sm text-gray-500 font-roboto">
            Manage your profile data, profession information, and security.
          </p>
        </div>*/}

        <TabsContent value="profile-data" className="mt-6">
          <ProfileDataTab />
        </TabsContent>

        <TabsContent value="my-profession" className="mt-6">
          <MyProfessionTab />
        </TabsContent>

        <TabsContent value="security" className="mt-6">
          <SecurityTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
