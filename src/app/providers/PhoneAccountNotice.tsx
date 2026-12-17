import type { CSSProperties } from 'react';
import type { NexusPhoneAccount } from '@/lib/nexus/providers';

const boxStyle: CSSProperties = {
  background: '#FFF8E6',
  border: '1px solid #F0D48A',
  borderRadius: 6,
  padding: '11px 14px',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '-0.03em',
  color: '#454545',
};

const buttonStyle: CSSProperties = {
  borderRadius: 6,
  padding: '8px 12px',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '-0.03em',
  whiteSpace: 'nowrap',
};

/** Shown in Add Provider when the typed phone number already has an account.
 *  A number can only have one account, so a customer has to be converted. */
export default function PhoneAccountNotice({
  account,
  converting,
  onConvert,
  onUndo,
}: {
  account: NexusPhoneAccount;
  converting: boolean;
  onConvert: () => void;
  onUndo: () => void;
}) {
  const name = [account.firstName, account.lastName].filter(Boolean).join(' ');
  const suffix = name ? ` (${name})` : '';

  if (account.isDeleted || account.role !== 'CUSTOMER') {
    return (
      <div className="mb-3" style={boxStyle}>
        This number already belongs to {account.isDeleted ? 'a deleted' : 'an existing'} {account.role.toLowerCase()} account{suffix}.
        Use a different number.
      </div>
    );
  }

  if (account.conversionBlockers.length > 0) {
    return (
      <div className="mb-3" style={boxStyle}>
        This number belongs to a customer{suffix}. They can&apos;t be converted to a provider yet because they have{' '}
        {account.conversionBlockers.join(' and ')}.
      </div>
    );
  }

  return (
    <div className="mb-3 d-flex justify-content-between align-items-center" style={{ ...boxStyle, gap: 14 }}>
      <div>
        <div style={{ color: '#000' }}>
          {converting
            ? `This customer${suffix} will become a provider when you save.`
            : `This number belongs to a customer${suffix}.`}
        </div>
        <div style={{ marginTop: 4 }}>
          As a provider they can no longer book services in the Serwise app. Their past bookings are kept.
          {account.walletBalance > 0 &&
            ` Their ₹${account.walletBalance.toFixed(2)} customer wallet balance moves to their provider wallet, where it can be paid out.`}
        </div>
      </div>
      {converting ? (
        <button type="button" onClick={onUndo} style={{ ...buttonStyle, background: 'transparent', color: '#181818', border: '1px solid #B7B7B7' }}>
          Undo
        </button>
      ) : (
        <button type="button" onClick={onConvert} style={{ ...buttonStyle, background: '#181818', color: '#FFFFFF', border: 'none' }}>
          Convert to Provider
        </button>
      )}
    </div>
  );
}
