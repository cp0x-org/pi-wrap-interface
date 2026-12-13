import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { Alert, Box, Button, FormControl, IconButton, MenuItem, Paper, Select, Stack, Typography } from '@mui/material';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import type { SelectChangeEvent } from '@mui/material/Select';
import { alpha, useTheme } from '@mui/material/styles';
import { useAccount, useBalance, useReadContract, useSwitchChain } from 'wagmi';
import { formatEther, parseEther } from 'viem';

import { wethABI } from '@/appconfig/abi/weth';
import { wrappedNativeChains, wrappedNativeTokenConfig, type WrappedNativeChainId } from '@/appconfig';
import { CustomInput } from 'components/CustomInput';
import { TokenIcon } from 'components/TokenIcon';
import { WrapFaq } from 'components/WrapFaq';
import { SuggestToken } from 'components/SuggestToken';
import { useWriteTransaction } from 'hooks/useWriteTransaction';
import ReceiptNotice from 'components/ReceiptNotice';
import { dispatchError, parseError } from 'utils/snackbar';

type Mode = 'wrap' | 'unwrap';

const DEFAULT_CHAIN_ID = wrappedNativeChains[0].chainId as WrappedNativeChainId;
const amountPattern = /^\d*(?:[.,]\d*)?$/;

// stable ids used to wire accessible names/descriptions in the AX tree
const ID = {
  heading: 'wrap-heading',
  rateNote: 'wrap-rate-note',
  networkWarning: 'wrap-network-warning',
  txStatus: 'wrap-tx-status',
  txError: 'wrap-tx-error',
  fromLabel: 'wrap-from-label',
  fromSymbol: 'wrap-from-symbol',
  fromBalance: 'wrap-from-balance',
  toLabel: 'wrap-to-label',
  toSymbol: 'wrap-to-symbol',
  toBalance: 'wrap-to-balance'
} as const;

const normalizeAmount = (value: string) => value.replace(',', '.');

const formatBalance = (value?: bigint) => {
  if (value === undefined) return '-';

  const formatted = Number(formatEther(value));
  if (!Number.isFinite(formatted)) return '0';
  if (formatted === 0) return '0';
  if (formatted < 0.000001) return '<0.000001';

  return formatted.toLocaleString(undefined, {
    maximumFractionDigits: 6
  });
};

const parseAmount = (value: string) => {
  const normalized = normalizeAmount(value);
  if (!normalized || normalized === '.') return null;

  try {
    return parseEther(normalized);
  } catch {
    return null;
  }
};

export default function WrapPage() {
  const theme = useTheme();
  const intl = useIntl();
  const { address, isConnected, chainId } = useAccount();
  const walletChainId = chainId ?? 0;
  const { switchChainAsync, isPending: isSwitchingChain } = useSwitchChain();

  const [mode, setMode] = useState<Mode>('wrap');
  const [selectedChainId, setSelectedChainId] = useState<WrappedNativeChainId>(DEFAULT_CHAIN_ID);
  const [amount, setAmount] = useState('');
  const [isSwapping, setIsSwapping] = useState(false);

  const { sendTransaction, txState, txError, resetTx, transaction, explorer, check } = useWriteTransaction(selectedChainId, address);
  const revision = useRef(0);
  const pendingDraft = useRef<{ revision: number; originalHash: string } | null>(null);
  const refreshed = useRef<string | null>(null);
  const selectedChain = wrappedNativeTokenConfig[selectedChainId];
  const walletChainSupported = walletChainId in wrappedNativeTokenConfig;
  const isWalletOnSelectedChain = walletChainId === selectedChainId;

  const {
    data: nativeBalance,
    refetch: refetchNativeBalance,
    isLoading: isNativeBalanceLoading
  } = useBalance({
    address,
    chainId: selectedChain.chainId,
    query: {
      enabled: !!address
    }
  });

  const {
    data: wrappedBalance,
    refetch: refetchWrappedBalance,
    isLoading: isWrappedBalanceLoading
  } = useReadContract({
    abi: wethABI.abi,
    address: selectedChain.wrappedAddress,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: selectedChain.chainId,
    query: {
      enabled: !!address
    }
  });

  const fromBalance = mode === 'wrap' ? nativeBalance?.value : (wrappedBalance as bigint | undefined);
  const toBalance = mode === 'wrap' ? (wrappedBalance as bigint | undefined) : nativeBalance?.value;
  const fromSymbol = mode === 'wrap' ? selectedChain.nativeSymbol : selectedChain.wrappedSymbol;
  const toSymbol = mode === 'wrap' ? selectedChain.wrappedSymbol : selectedChain.nativeSymbol;

  const amountValue = useMemo(() => parseAmount(amount), [amount]);
  const hasAmount = amountValue !== null && amountValue > 0n;
  const hasInsufficientBalance = !!amountValue && fromBalance !== undefined && amountValue > fromBalance;
  const isBalanceLoading = isNativeBalanceLoading || isWrappedBalanceLoading;
  const signing = txState === 'submitting';
  const isTxBusy = signing || txState === 'submitted';
  const observing = isTxBusy && transaction?.status !== 'unknown';

  useEffect(() => {
    revision.current++;
    if (walletChainSupported) {
      setSelectedChainId(walletChainId as WrappedNativeChainId);
      setAmount('');
      resetTx();
    }
  }, [address, resetTx, walletChainId, walletChainSupported]);

  useEffect(() => {
    if (!transaction || transaction.status === 'waiting' || transaction.status === 'unknown') {
      refreshed.current = null;
      return;
    }
    const submitted = pendingDraft.current;
    if (submitted?.originalHash === transaction.originalHash) {
      pendingDraft.current = null;
      if (transaction.status === 'confirmed' && submitted.revision === revision.current) setAmount('');
    }
    // A replacement may move a different amount. Even a revert or a
    // cancellation can change the native balance.
    const identity = [transaction.owner, transaction.chainId, transaction.hash].join(':');
    if (refreshed.current === identity) return;
    refreshed.current = identity;
    void refetchNativeBalance();
    void refetchWrappedBalance();
  }, [transaction, refetchNativeBalance, refetchWrappedBalance]);

  useEffect(() => {
    if (txState === 'error') dispatchError(parseError(txError, intl.formatMessage({ id: 'tx.failed' })));
  }, [intl, txError, txState]);

  const handleNetworkChange = useCallback(
    async (event: SelectChangeEvent<number>) => {
      const nextChainId = Number(event.target.value) as WrappedNativeChainId;
      const previousChainId = selectedChainId;

      revision.current++;
      setSelectedChainId(nextChainId);
      setAmount('');
      resetTx();

      if (!isConnected || walletChainId === nextChainId) return;

      try {
        await switchChainAsync({ chainId: nextChainId });
      } catch (error) {
        setSelectedChainId(previousChainId);
        dispatchError(parseError(error, intl.formatMessage({ id: 'tx.switchNetworkFailed' })));
      }
    },
    [intl, isConnected, resetTx, selectedChainId, switchChainAsync, walletChainId]
  );

  const handleSwap = () => {
    if (signing) return;
    revision.current++;
    setIsSwapping(true);
    setTimeout(() => setIsSwapping(false), 300);
    setMode((prev) => (prev === 'wrap' ? 'unwrap' : 'wrap'));
    setAmount('');
    resetTx();
  };

  const handleAmountChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    if (!amountPattern.test(nextValue)) return;

    revision.current++;
    setAmount(nextValue);
    if (txState === 'error') resetTx();
  };

  const handleMax = () => {
    if (fromBalance === undefined) return;
    revision.current++;
    setAmount(formatEther(fromBalance));
    resetTx();
  };

  const handleSubmit = async () => {
    if (!amountValue || !isConnected || !address || hasInsufficientBalance || isTxBusy) return;

    if (!isWalletOnSelectedChain) {
      try {
        await switchChainAsync({ chainId: selectedChainId });
      } catch (error) {
        dispatchError(parseError(error, intl.formatMessage({ id: 'tx.switchNetworkFailed' })));
      }
      return;
    }

    const draft = ++revision.current;
    const summary = selectedChain.chainName + ' · ' + formatEther(amountValue) + ' ' + fromSymbol + ' → ' + toSymbol;
    const common = { abi: wethABI.abi, address: selectedChain.wrappedAddress, chainId: selectedChainId, account: address };
    const result =
      mode === 'wrap'
        ? await sendTransaction({ ...common, functionName: 'deposit', value: amountValue as never }, summary)
        : await sendTransaction({ ...common, functionName: 'withdraw', args: [amountValue] }, summary);
    if (draft !== revision.current) return;
    if (result?.status === 'unknown' || result?.status === 'waiting') {
      pendingDraft.current = { revision: draft, originalHash: result.originalHash };
    } else if (result?.status === 'confirmed') {
      setAmount('');
    }
  };

  // The panel is marked up as a <form> purely for semantics/landmarks. Submission
  // stays driven by the action button's onClick, so implicit submission is a no-op.
  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  const actionLabel = useMemo(() => {
    const t = (id: string, values?: Record<string, string>) => intl.formatMessage({ id }, values);

    if (!isConnected) return t('wallet.connect');
    if (!walletChainSupported) return t('wrap.action.unsupportedNetwork');
    if (!isWalletOnSelectedChain) return t('wrap.action.switchTo', { chain: selectedChain.chainName });
    if (txState === 'submitted') return t('receipt.waiting');
    if (!amount) return t(mode === 'wrap' ? 'wrap.action.enterAmount.wrap' : 'wrap.action.enterAmount.unwrap');
    if (!hasAmount) return t('wrap.action.invalidAmount');
    if (hasInsufficientBalance) return t('wrap.action.insufficientBalance', { symbol: fromSymbol });
    if (isSwitchingChain) return t('wrap.action.switchingNetwork');
    if (isTxBusy) return t(mode === 'wrap' ? 'wrap.action.wrapping' : 'wrap.action.unwrapping');
    if (txState === 'error') return t('wrap.action.retry');

    return t(mode === 'wrap' ? 'wrap.action.wrap' : 'wrap.action.unwrap');
  }, [
    amount,
    fromSymbol,
    hasAmount,
    hasInsufficientBalance,
    intl,
    isConnected,
    isSwitchingChain,
    isTxBusy,
    isWalletOnSelectedChain,
    mode,
    selectedChain.chainName,
    txState,
    walletChainSupported
  ]);

  // Longer, context-rich name for AT/agents. Returns undefined when the visible
  // label is already unambiguous, so the visible text stays the accessible name.
  const actionAriaLabel = useMemo(() => {
    if (!isConnected || !walletChainSupported) return undefined;

    const chain = selectedChain.chainName;
    const t = (id: string, values?: Record<string, string>) => intl.formatMessage({ id }, values);

    if (!isWalletOnSelectedChain) return t('wrap.action.aria.switchTo', { chain });
    if (!amount)
      return t(mode === 'wrap' ? 'wrap.action.aria.enterAmount.wrap' : 'wrap.action.aria.enterAmount.unwrap', {
        from: fromSymbol,
        to: toSymbol,
        chain
      });
    if (!hasAmount || hasInsufficientBalance || isSwitchingChain || txState === 'submitted') return undefined;

    const operation = { amount: normalizeAmount(amount), from: fromSymbol, to: toSymbol, chain };

    if (isTxBusy) return t(mode === 'wrap' ? 'wrap.action.aria.wrapping' : 'wrap.action.aria.unwrapping', operation);
    if (txState === 'error') return t(mode === 'wrap' ? 'wrap.action.aria.retry.wrap' : 'wrap.action.aria.retry.unwrap', operation);

    return t(mode === 'wrap' ? 'wrap.action.aria.wrap' : 'wrap.action.aria.unwrap', operation);
  }, [
    amount,
    fromSymbol,
    hasAmount,
    hasInsufficientBalance,
    intl,
    isConnected,
    isSwitchingChain,
    isTxBusy,
    isWalletOnSelectedChain,
    mode,
    selectedChain.chainName,
    toSymbol,
    txState,
    walletChainSupported
  ]);

  const actionDescribedBy =
    [
      isConnected && !walletChainSupported ? ID.networkWarning : null,
      transaction ? ID.txStatus : null,
      txState === 'error' ? ID.txError : null,
      ID.rateNote
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  const isActionDisabled =
    isConnected && (!walletChainSupported || !hasAmount || hasInsufficientBalance || isSwitchingChain || isTxBusy || isBalanceLoading);

  const panelBg = alpha(theme.palette.text.primary, 0.045);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: { xs: 3, sm: 4 },
        py: { xs: 2, md: 4 }
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 460,
          borderRadius: 'var(--r-card)',
          p: { xs: 1.5, sm: 2 }
        }}
      >
        <Stack
          component="form"
          spacing={2}
          noValidate
          onSubmit={handleFormSubmit}
          aria-labelledby={ID.heading}
          aria-describedby={ID.rateNote}
          aria-busy={observing || isSwitchingChain}
        >
          {/* Header */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Typography id={ID.heading} component="h1" variant="h5" fontWeight={700}>
              {intl.formatMessage({ id: mode === 'wrap' ? 'wrap.title.wrap' : 'wrap.title.unwrap' })}
            </Typography>

            <FormControl size="small" sx={{ minWidth: { xs: 128, sm: 142 } }}>
              <Select
                value={selectedChainId}
                onChange={handleNetworkChange}
                disabled={isSwitchingChain}
                inputProps={{ 'aria-label': intl.formatMessage({ id: 'wrap.network.aria' }) }}
                sx={{
                  height: 40,
                  borderRadius: 'var(--r-pill)',
                  bgcolor: 'var(--surface2)',
                  boxShadow: 'var(--sh-button)',
                  '&:hover': { bgcolor: 'var(--menu-hover)' }
                }}
              >
                {wrappedNativeChains.map((chain) => (
                  <MenuItem key={chain.chainId} value={chain.chainId}>
                    {chain.chainName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {isConnected && !walletChainSupported && (
            <Alert severity="warning" id={ID.networkWarning}>
              {intl.formatMessage({ id: 'wrap.network.unsupported' })}
            </Alert>
          )}

          {/* From panel */}
          <Stack
            spacing={1}
            role="group"
            aria-labelledby={`${ID.fromLabel} ${ID.fromSymbol}`}
            sx={{
              borderRadius: 'var(--r-card)',
              p: { xs: 1.5, sm: 2 },
              bgcolor: `var(--surface3, ${panelBg})`
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'center' }}>
              <Typography id={ID.fromLabel} variant="body2" color="text.secondary">
                {intl.formatMessage({ id: 'wrap.direction.from' })}
              </Typography>
              <Typography id={ID.fromBalance} variant="body2" color="text.secondary" sx={{ textAlign: 'end', overflowWrap: 'anywhere' }}>
                {intl.formatMessage({ id: 'wrap.balance' }, { value: isConnected ? formatBalance(fromBalance) : '-', symbol: fromSymbol })}
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 1, sm: 1.5 } }}>
              <CustomInput
                fullWidth
                id="wrap-amount"
                value={amount}
                onChange={handleAmountChange}
                disabled={!isConnected || signing}
                placeholder="0"
                inputProps={{
                  inputMode: 'decimal',
                  'aria-label': intl.formatMessage(
                    { id: mode === 'wrap' ? 'wrap.amount.aria.wrap' : 'wrap.amount.aria.unwrap' },
                    { symbol: fromSymbol }
                  ),
                  'aria-describedby': ID.fromBalance,
                  'aria-invalid': hasInsufficientBalance
                }}
                sx={{
                  flex: '1 1 14ch',
                  fontSize: 'clamp(16px, 4.2vw, 24px)',
                  fontWeight: 600
                }}
              />

              <Box sx={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginInlineStart: 'auto' }}>
                <Box sx={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <TokenIcon symbol={fromSymbol} avatarProps={{ sx: { width: 34, height: 34 } }} />
                    <Typography id={ID.fromSymbol} component="div" variant="h4" sx={{ minWidth: 52 }}>
                      {fromSymbol}
                    </Typography>
                  </Stack>
                </Box>
                <Button
                  variant="text"
                  size="small"
                  onClick={handleMax}
                  disabled={!isConnected || fromBalance === undefined || signing}
                  aria-label={intl.formatMessage({ id: 'wrap.max.aria' }, { symbol: fromSymbol })}
                  sx={{ minWidth: 0, minHeight: 32, px: 1, py: 0, borderRadius: 'var(--r-pill)', fontSize: 'var(--t-meta-size)' }}
                >
                  {intl.formatMessage({ id: 'wrap.max' })}
                </Button>
              </Box>
            </Box>
          </Stack>
          {/* Swap direction button */}
          <Box sx={{ display: 'flex', justifyContent: 'center', my: -0.5 }}>
            <IconButton
              onClick={handleSwap}
              disabled={signing}
              aria-label={intl.formatMessage(
                { id: mode === 'wrap' ? 'wrap.swap.toUnwrap.aria' : 'wrap.swap.toWrap.aria' },
                { native: selectedChain.nativeSymbol, wrapped: selectedChain.wrappedSymbol }
              )}
              sx={{
                width: 40,
                height: 40,
                borderRadius: 'var(--r-pill)',
                bgcolor: 'var(--surface2)',
                boxShadow: 'var(--sh-button)',
                transition: 'transform 0.3s ease',
                transform: isSwapping ? 'rotate(180deg)' : 'rotate(0deg)',
                '&:hover': {
                  bgcolor: 'var(--menu-hover)'
                }
              }}
            >
              <SwapVertIcon fontSize="small" />
            </IconButton>
          </Box>

          {/* To panel */}
          <Stack
            spacing={1}
            role="group"
            aria-labelledby={`${ID.toLabel} ${ID.toSymbol}`}
            sx={{
              borderRadius: 'var(--r-card)',
              p: { xs: 1.5, sm: 2 },
              bgcolor: `var(--surface3, ${panelBg})`
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <Typography id={ID.toLabel} variant="body2" color="text.secondary">
                {intl.formatMessage({ id: 'wrap.direction.to' })}
              </Typography>
              <Typography id={ID.toBalance} variant="body2" color="text.secondary" sx={{ textAlign: 'end', overflowWrap: 'anywhere' }}>
                {intl.formatMessage({ id: 'wrap.balance' }, { value: isConnected ? formatBalance(toBalance) : '-', symbol: toSymbol })}
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, pt: 1, alignItems: 'center' }}>
              <Typography
                component="div"
                variant="h2"
                sx={{
                  minWidth: 0,
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  fontSize: 'clamp(16px, 4.2vw, 24px)',
                  color: 'text.secondary',
                  py: 1
                }}
              >
                {amount || '0'}
              </Typography>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ flexShrink: 0 }}>
                <TokenIcon symbol={toSymbol} avatarProps={{ sx: { width: 34, height: 34 } }} />
                <Typography id={ID.toSymbol} component="div" variant="h4" sx={{ minWidth: 52 }}>
                  {toSymbol}
                </Typography>
              </Stack>
            </Box>

            <Box sx={{ height: 5 }} />
          </Stack>

          {transaction && <ReceiptNotice id={ID.txStatus} transaction={transaction} explorer={explorer} onCheck={() => void check()} />}

          {txState === 'error' && (
            <Alert severity="error" id={ID.txError}>
              {parseError(txError, intl.formatMessage({ id: 'tx.failed' }))}
            </Alert>
          )}

          <ConnectButton.Custom>
            {({ openConnectModal, mounted }) => {
              const ready = mounted;

              return (
                <Button
                  type="button"
                  variant="contained"
                  size="large"
                  fullWidth
                  disabled={!ready || isActionDisabled}
                  onClick={isConnected ? handleSubmit : openConnectModal}
                  aria-label={actionAriaLabel}
                  aria-describedby={actionDescribedBy}
                  aria-busy={observing || isSwitchingChain}
                  sx={{ borderRadius: 'var(--r-control)', overflowWrap: 'anywhere' }}
                >
                  {actionLabel}
                </Button>
              );
            }}
          </ConnectButton.Custom>

          <Typography id={ID.rateNote} variant="caption" color="text.secondary" textAlign="center">
            {intl.formatMessage(
              { id: 'wrap.rateNote' },
              {
                native: selectedChain.nativeSymbol,
                wrapped: selectedChain.wrappedSymbol,
                chain: selectedChain.chainName
              }
            )}
          </Typography>
        </Stack>
      </Paper>

      <SuggestToken />
      <WrapFaq />
    </Box>
  );
}
