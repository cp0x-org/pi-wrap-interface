import type { ComponentProps } from 'react';
import { useIntl } from 'react-intl';
import { ConnectButton } from '@rainbow-me/rainbowkit';

interface ConnectButtonCustomProps {
  showBalance?: boolean;
  chainStatus?: 'full' | 'icon' | 'name' | 'none';
  accountStatus?: ComponentProps<typeof ConnectButton>['accountStatus'];
  label?: string;
}

const ConnectButtonCustom = ({
  showBalance = false,
  chainStatus = 'icon',
  accountStatus,
  label
}: ConnectButtonCustomProps) => {
  const intl = useIntl();

  return (
    <ConnectButton
      chainStatus={chainStatus}
      showBalance={showBalance}
      accountStatus={accountStatus}
      label={label ?? intl.formatMessage({ id: 'wallet.connect' })}
    />
  );
};

export default ConnectButtonCustom;
