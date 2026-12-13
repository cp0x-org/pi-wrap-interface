import { useCallback, useRef, useState } from 'react';
import { useWriteContract } from 'wagmi';
import type { Address } from 'viem';
import { useReceipt } from './useReceipt';
import { receipts } from 'utils/receipts';

type Attempt = { key: string; error?: Error };

export const useWriteTransaction = (chainId: number, owner?: Address) => {
  const scope = owner ? { owner, chainId, operation: 'wrap' } : undefined;
  const observation = useReceipt(scope);
  const { key, transaction, wait } = observation;
  const { writeContractAsync } = useWriteContract();
  const [attempt, setAttempt] = useState<Attempt>();
  const signing = useRef<Attempt | null>(null);
  const current = attempt?.key === key ? attempt : undefined;

  const sendTransaction = async (config: Parameters<typeof writeContractAsync>[0], summary: string) => {
    if (!scope || signing.current || observation.pending || observation.signing) return;
    const prompt = { key };
    signing.current = prompt;
    setAttempt(prompt);
    try {
      const outcome = await receipts.submit(
        { ...scope, label: config.functionName as string, summary },
        async () => {
          const hash = await writeContractAsync(config);
          signing.current = null;
          setAttempt((active) => (active === prompt ? undefined : active));
          return hash;
        },
        wait
      );
      return outcome;
    } catch (error) {
      setAttempt({ key, error: error instanceof Error ? error : new Error(String(error)) });
    } finally {
      if (signing.current === prompt) signing.current = null;
    }
  };

  // A draft reset can dismiss only a pre-submission error.
  const resetTx = useCallback(() => setAttempt((previous) => (previous?.error ? undefined : previous)), []);
  const txState = observation.pending
    ? 'submitted'
    : observation.signing
      ? 'submitting'
      : current?.error
        ? 'error'
        : attempt && !attempt.error
          ? 'submitting'
          : 'idle';
  return { ...observation, sendTransaction, txState, txError: current?.error ?? null, resetTx, transaction };
};
