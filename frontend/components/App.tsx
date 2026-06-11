"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, isAddress } from "viem";
import { ConnectButton } from "./ConnectButton";
import { TopUpPanel } from "./TopUpPanel";
const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const FONT = '"Palatino Linotype", "Book Antiqua", Palatino, serif';
const fmt = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const usd = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ABI = [
  { name: "lock", type: "function", stateMutability: "payable", inputs: [{ name: "label", type: "string" }, { name: "unlockDays", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "topUp", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "withdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "matured", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bool" }] },
  { name: "get", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "owner", type: "address" }, { name: "label", type: "string" }, { name: "amount", type: "uint256" }, { name: "unlock", type: "uint256" }, { name: "withdrawn", type: "bool" }, { name: "at", type: "uint256" }] }] },
  { name: "getMine", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
function VaultRow({ id, me, busy, write }: { id: bigint; me?: string; busy: boolean; write: (fn: string, args: any[], value?: bigint) => void }) {
  const { data: v } = useReadContract({ address: ADDR, abi: ABI, functionName: "get", args: [id] });
  if (!v) return null;
  const mine = me?.toLowerCase() === v.owner.toLowerCase();
  const unlockMs = Number(v.unlock) * 1000; const ready = Date.now() >= unlockMs;
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center gap-3 hover:border-sky-500/40 transition-colors">
      <div className="w-10 h-10 rounded-2xl bg-sky-500/15 grid place-items-center text-lg shrink-0">☔</div>
      <div className="flex-1 min-w-0"><div className="font-bold text-sky-200">${usd(v.amount)}</div><div className="text-[11px] text-gray-500 truncate" style={{ fontFamily: FONT }}>{v.label || `#${id}`} · {ready ? "unlocked" : "unlocks " + new Date(unlockMs).toLocaleDateString()}</div></div>
      {v.withdrawn ? <span className="text-xs text-gray-500 shrink-0">Withdrawn ✓</span> : mine ? <button onClick={() => write("withdraw", [id])} disabled={busy || !ready} className="text-xs bg-sky-500 text-white font-bold px-3 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-40 shrink-0">{busy ? "…" : ready ? "Withdraw" : "Locked"}</button> : <span className="text-xs text-gray-600 shrink-0">{fmt(v.owner)}</span>}
    </div>
  );
}
export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<string>("new");
  const [form, setForm] = useState({ label: "", amount: "", days: "30" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if (!isSuccess) return; reset(); setForm({ label: "", amount: "", days: "30" }); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const n = total !== undefined ? Number(total) : 0;
  const write = (fn: string, args: any[], value?: bigint) => writeContract({ address: ADDR, abi: ABI, functionName: fn as any, args, value });
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#0a0a0a]/80 border-b border-gray-800/80 px-5 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-sky-700 grid place-items-center text-xl shadow-lg shadow-sky-500/30">☔</span>
          <div className="leading-tight"><div className="text-[15px] font-bold text-sky-100" style={{ fontFamily: FONT }}>Arc Rainyday</div><div className="text-[10px] text-gray-500" style={{ fontFamily: FONT }}>For a rainy day</div></div>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-10 space-y-7">
        <div className="text-center space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-sky-300 to-sky-400" style={{ fontFamily: FONT }}>Rainy-day fund</h1>
          <p className="text-gray-400 text-sm">Set aside USDC for emergencies, locked until you need it.</p>
        </div>
        <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1 w-fit mx-auto">
          {([["new","New"],["topup","Top up"],["browse","Funds"]] as const).map(([t, label]) => <button key={t} onClick={() => setTab(t as any)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-gradient-to-r from-sky-500 to-sky-600 text-white shadow-lg shadow-sky-500/20" : "text-gray-400 hover:text-gray-200"}`}>{label}</button>)}
        </div>
        {busy && <div className="text-center text-sm text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet…" : "Processing…"}</div>}
        {tab === "browse" && (n > 0 ? <div className="space-y-3">{Array.from({ length: n }, (_, i) => BigInt(n - 1 - i)).map(id => <VaultRow key={id.toString()} id={id} me={address} busy={busy} write={write} />)}</div> : <div className="text-center text-sm text-gray-500 py-10">No vaults yet — lock your first ☔</div>)}
        {tab === "new" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} placeholder="Goal name (e.g. Vacation)" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-sky-500" />
          <div className="grid grid-cols-2 gap-3"><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span><input value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} type="number" placeholder="Amount" className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-7 pr-3 py-2.5 text-sm focus:outline-none" /></div><input value={form.days} onChange={e => setForm(f => ({ ...f, days: e.target.value }))} type="number" placeholder="Lock days" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div>
          <button onClick={() => write("lock", [form.label, BigInt(form.days || "0")], parseEther(form.amount || "0"))} disabled={!isConnected || busy || !(Number(form.amount) > 0)} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-sky-500 to-sky-600 text-white hover:opacity-90 disabled:opacity-40">{busy ? "…" : "Lock & save ☔"}</button>
        </div>}
        {tab === "topup" && <TopUpPanel heading="Top up balance" color="sky" />}
      </main>
      <footer className="border-t border-gray-800 py-5 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}