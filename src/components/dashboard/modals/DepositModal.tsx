import { X } from 'lucide-react'

interface DepositModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function DepositModal({ isOpen, onClose }: DepositModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="fund-wallet-title" className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 p-1"><X size={20} /></button>
        <h2 id="fund-wallet-title" className="text-xl font-bold">Fund your wallet</h2>
        <p className="mt-4 text-sm text-gray-700">Self-service bank and crypto deposits are not available. Contact Pedxo support to request a wallet credit. Do not send funds to an unverified bank account or crypto address.</p>
        <button type="button" onClick={onClose} className="mt-6 rounded-full bg-[#1CA045] px-5 py-2 text-sm font-semibold text-white">Close</button>
      </div>
    </div>
  )
}
