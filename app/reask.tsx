import { Paywall } from '@/features/paywall/Paywall';

/** Shown once, as a sheet, after the seventh completed reading day (lib/asks). Same free path: "Agora não". */
export default function Reask() {
  return <Paywall mode="reask" />;
}
