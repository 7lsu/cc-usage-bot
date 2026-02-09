"use client";

import * as React from "react";
import useSWR from "swr";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountTable } from "@/components/account-table";
import {
  AccountDialog,
  DeleteConfirmDialog,
} from "@/components/account-dialog";
import { UsageDetailDialog } from "@/components/usage-detail-dialog";
import { UsageOverviewChart } from "@/components/usage-overview-chart";
import { AccountWithUsage } from "@/lib/types";

const fetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  });

export default function DashboardPage() {
  const {
    data: accounts,
    isLoading,
    mutate,
  } = useSWR<AccountWithUsage[]>("/api/accounts", fetcher, {
    refreshInterval: 300000,
  });

  // Dialog states
  const [accountDialogOpen, setAccountDialogOpen] = React.useState(false);
  const [editingAccount, setEditingAccount] =
    React.useState<AccountWithUsage | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletingAccount, setDeletingAccount] =
    React.useState<AccountWithUsage | null>(null);
  const [usageDialogOpen, setUsageDialogOpen] = React.useState(false);
  const [viewingAccount, setViewingAccount] =
    React.useState<AccountWithUsage | null>(null);
  const [refreshingId, setRefreshingId] = React.useState<number | null>(null);
  const [isRefreshingAll, setIsRefreshingAll] = React.useState(false);

  function handleAddAccount() {
    setEditingAccount(null);
    setAccountDialogOpen(true);
  }

  function handleEditAccount(account: AccountWithUsage) {
    setEditingAccount(account);
    setAccountDialogOpen(true);
  }

  function handleDeleteAccount(account: AccountWithUsage) {
    setDeletingAccount(account);
    setDeleteDialogOpen(true);
  }

  function handleViewHistory(account: AccountWithUsage) {
    setViewingAccount(account);
    setUsageDialogOpen(true);
  }

  async function handleRefreshAccount(account: AccountWithUsage) {
    setRefreshingId(account.id);
    try {
      await fetch(`/api/accounts/${account.id}/fetch`, { method: "POST" });
      await mutate();
    } catch (err) {
      console.error("Failed to refresh:", err);
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleSaveAccount(data: {
    name: string;
    headers: string;
    proxy: string;
    note: string;
  }) {
    if (editingAccount) {
      // Update
      const body: Record<string, string> = {
        name: data.name,
        note: data.note,
      };
      // Only include headers/proxy if they have actual values
      if (data.headers && data.headers.trim()) body.headers = data.headers;
      if (data.proxy && data.proxy.trim()) body.proxy = data.proxy;

      const res = await fetch(`/api/accounts/${editingAccount.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Failed to update account" }));
        throw new Error(err.error || "Failed to update account");
      }
    } else {
      // Create
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Failed to create account" }));
        throw new Error(err.error || "Failed to create account");
      }
    }
    await mutate();
  }

  async function handleConfirmDelete() {
    if (!deletingAccount) return;
    const res = await fetch(`/api/accounts/${deletingAccount.id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete account");
    await mutate();
  }

  async function handleRefreshAll() {
    if (!accounts) return;
    setIsRefreshingAll(true);
    try {
      const activeAccounts = accounts.filter((a) => a.status === "active");
      await Promise.allSettled(
        activeAccounts.map((account) =>
          fetch(`/api/accounts/${account.id}/fetch`, { method: "POST" })
        )
      );
      await mutate();
    } finally {
      setIsRefreshingAll(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Claude 用量监控
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              监控所有 Claude 账号的用量情况，每小时自动采集
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleRefreshAll}>
              <RefreshCw
                className={`h-4 w-4 mr-1.5 ${isRefreshingAll ? "animate-spin" : ""}`}
              />
              全部刷新
            </Button>
            <Button size="sm" onClick={handleAddAccount}>
              <Plus className="h-4 w-4 mr-1.5" />
              添加账号
            </Button>
          </div>
        </div>

        {/* Account Table */}
        <div className="mb-8">
          <AccountTable
            accounts={accounts ?? []}
            isLoading={isLoading}
            onEdit={handleEditAccount}
            onDelete={handleDeleteAccount}
            onRefresh={handleRefreshAccount}
            onViewHistory={handleViewHistory}
          />
        </div>

        {/* Overview Chart */}
        <UsageOverviewChart />

        {/* Dialogs */}
        <AccountDialog
          open={accountDialogOpen}
          onOpenChange={setAccountDialogOpen}
          account={editingAccount}
          onSave={handleSaveAccount}
        />
        <DeleteConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          account={deletingAccount}
          onConfirm={handleConfirmDelete}
        />
        <UsageDetailDialog
          open={usageDialogOpen}
          onOpenChange={setUsageDialogOpen}
          account={viewingAccount}
        />
      </div>
    </div>
  );
}
