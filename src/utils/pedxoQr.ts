export interface ParsedPedxoQr {
  accountNumber: string
  currency?: string
  name?: string
}

export function buildPedxoTransferQrValue(params: {
  accountNumber: string
  currency: string
  name?: string
}): string {
  const qs = new URLSearchParams({
    account: params.accountNumber.trim(),
    currency: params.currency.trim().toUpperCase(),
  })
  if (params.name?.trim()) {
    qs.set('name', params.name.trim())
  }
  return `pedxo://transfer?${qs.toString()}`
}

export function parsePedxoQrPayload(raw: string): ParsedPedxoQr | null {
  const trimmed = (raw || '').trim()
  if (!trimmed) return null

  if (trimmed.toLowerCase().startsWith('pedxo://')) {
    try {
      const url = new URL(trimmed)
      const accountNumber =
        url.searchParams.get('account') ||
        url.searchParams.get('account_number') ||
        url.searchParams.get('email') ||
        ''
      const currency = url.searchParams.get('currency')?.toUpperCase() || undefined
      const name = url.searchParams.get('name') || undefined
      if (accountNumber.trim()) {
        return { accountNumber: accountNumber.trim(), currency, name }
      }
    } catch {
      // fall through
    }
  }

  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed)
      const accountNumber = obj?.account_number || obj?.account || obj?.email
      if (typeof accountNumber === 'string' && accountNumber.trim()) {
        return {
          accountNumber: accountNumber.trim(),
          currency: typeof obj?.currency === 'string' ? obj.currency.toUpperCase() : undefined,
          name: typeof obj?.name === 'string' ? obj.name : undefined,
        }
      }
    } catch {
      // fall through
    }
  }

  return { accountNumber: trimmed }
}
