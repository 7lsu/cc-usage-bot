'use client'

import * as React from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { AccountWithUsage } from '@/lib/types'

interface AccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: AccountWithUsage | null // null = create mode
  onSave: (data: { name: string; headers: string; proxy: string; note: string }) => Promise<void>
}

export function AccountDialog({ open, onOpenChange, account, onSave }: AccountDialogProps) {
  const [name, setName] = React.useState('')
  const [headers, setHeaders] = React.useState('')
  const [proxy, setProxy] = React.useState('')
  const [note, setNote] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')

  const isEdit = !!account

  React.useEffect(() => {
    if (account) {
      setName(account.name)
      setHeaders('') // Don't pre-fill headers for security
      setProxy('') // Don't pre-fill proxy for security
      setNote(account.note)
    } else {
      setName('')
      setHeaders('')
      setProxy('')
      setNote('')
    }
    setError('')
  }, [account, open])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSave({ name, headers, proxy, note })
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? '编辑账号' : '添加账号'}</DialogTitle>
          <DialogDescription>{isEdit ? '修改账号信息。' : '添加一个新的 Claude 账号进行用量监控。'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">账号名称</Label>
            <Input
              id="name"
              placeholder="例: user@example.com"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="headers">Headers (JSON)</Label>
            <Textarea
              id="headers"
              placeholder={
                isEdit
                  ? '留空则不更新'
                  : '{"cookie": "lastActiveOrg=uuid-xxx; sessionKey=sk-ant-...", "anthropic-device-id": "..."}'
              }
              value={headers}
              onChange={(e) => setHeaders(e.target.value)}
              required={!isEdit}
              className="font-mono text-xs min-h-[80px] max-h-[160px] resize-y [field-sizing:fixed]"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="proxy">代理</Label>
            <Input
              id="proxy"
              placeholder={isEdit ? '留空则不更新' : 'host:port:user:pass'}
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="note">备注</Label>
            <Input id="note" placeholder="可选备注信息" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? '保存中...' : isEdit ? '保存修改' : '添加账号'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface DeleteConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: AccountWithUsage | null
  onConfirm: () => Promise<void>
}

export function DeleteConfirmDialog({ open, onOpenChange, account, onConfirm }: DeleteConfirmDialogProps) {
  const [deleting, setDeleting] = React.useState(false)

  async function handleDelete() {
    setDeleting(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch (err) {
      console.error('Failed to delete account:', err)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>确认删除</DialogTitle>
          <DialogDescription>
            确定要删除账号 <strong>{account?.name}</strong> 吗？此操作将同时删除该账号的所有历史用量数据，且不可撤销。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting ? '删除中...' : '确认删除'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
