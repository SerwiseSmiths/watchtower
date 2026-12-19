'use client';

import { useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { dmSans } from '../../tickets/fonts';
import { formatCurrency } from '../../providers/mapProvider';
import RootSidebar from '@/components/RootSidebar';
import type { NexusCustomerDetail, CustomerAddressInput } from '@/lib/nexus/customers';
import { createAddressAction, updateAddressAction, archiveAddressAction, restoreAddressAction } from './actions';
import AddressMapModal from './AddressMapModal';
import AddressRow from './AddressRow';
import BasicDetailsForm from './BasicDetailsForm';
import ProfilePhoto from './ProfilePhoto';
import { MailIcon, PhoneIcon } from './icons';
import NotificationEventsButton from '@/components/notification-events/NotificationEventsButton';

// Layout follows the Figma "Customer" frame: one 718px column, centred beside the sidebar.

type Tab = 'basic' | 'subscription' | 'wallet' | 'tickets';

const headingStyle: CSSProperties = { fontSize: 22, fontWeight: 600, lineHeight: '29px', letterSpacing: '-0.03em', color: '#181818' };

const mutedStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#8A8A8A' };

const contactStyle: CSSProperties = {
  background: '#FFFFFF',
  borderRadius: 3,
  padding: '6px 12px',
  gap: 5,
  fontSize: 10,
  fontWeight: 600,
  lineHeight: '12px',
  letterSpacing: '-0.03em',
  color: '#181818',
  textDecoration: 'none',
};

/** "12 September 2025", in India time so server and browser render the same day. */
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

function TabButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        background: active ? '#FFFFFF' : 'transparent',
        border: 'none',
        borderRadius: 5,
        padding: '6px 12px',
        fontSize: 10,
        fontWeight: 500,
        letterSpacing: '-0.03em',
        color: '#000000',
      }}
    >
      {label}
    </button>
  );
}

export default function CustomerDetailView({ customer }: { customer: NexusCustomerDetail }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('basic');

  const [showArchived, setShowArchived] = useState(false);
  const [addingAddress, setAddingAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);

  const name = [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.phoneNo;
  const addresses = customer.addresses.filter((a) => a.isDeleted === showArchived);

  async function handleSaveNewAddress(input: CustomerAddressInput) {
    setSavingAddress(true);
    try {
      await createAddressAction(customer.id, input);
      setAddingAddress(false);
      setShowArchived(false); // so the new address is in view
      router.refresh();
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleSaveEditedAddress(addressId: string, input: CustomerAddressInput) {
    setSavingAddress(true);
    try {
      await updateAddressAction(customer.id, addressId, input);
      setEditingAddressId(null);
      router.refresh();
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleArchive(addressId: string) {
    await archiveAddressAction(customer.id, addressId);
    router.refresh();
  }

  async function handleRestore(addressId: string) {
    await restoreAddressAction(customer.id, addressId);
    router.refresh();
  }

  return (
    <div className={dmSans.className} style={{ minHeight: '100vh', minWidth: 'fit-content', background: '#E5E5E5', display: 'flex' }}>
      <RootSidebar />

      <main className="flex-grow-1" style={{ padding: '44px 40px' }}>
        <div style={{ width: 718, margin: '0 auto' }}>
          <button
            type="button"
            onClick={() => router.push('/customers')}
            style={{ ...mutedStyle, background: 'none', border: 'none', marginBottom: 15, padding: 0 }}
          >
            ‹ Back to Customers
          </button>

          <ProfilePhoto customerId={customer.id} name={name} avatar={customer.avatar} />

          <div className="d-flex align-items-center justify-content-between" style={{ gap: 20, marginTop: 5 }}>
            <div>
              <div style={headingStyle}>{name}</div>
              <div style={{ fontSize: 12, fontWeight: 600, lineHeight: '16px', letterSpacing: '-0.03em', color: '#454545' }}>
                Since : {longDate(customer.createdAt)}
              </div>
            </div>

            <div className="d-flex flex-shrink-0" style={{ gap: 3 }}>
              <a href={`tel:${customer.phoneNo}`} className="d-flex align-items-center" style={contactStyle}>
                <PhoneIcon /> Call Now
              </a>
              {customer.email && (
                <a href={`mailto:${customer.email}`} className="d-flex align-items-center" style={contactStyle}>
                  <MailIcon /> Send Mail
                </a>
              )}
              <NotificationEventsButton scope={{ userId: customer.id }} title={`Pushes sent to ${name}`} style={contactStyle} />
            </div>
          </div>

          <div
            className="d-flex justify-content-center"
            style={{ background: '#D2D2D2', borderRadius: 5, padding: 2, gap: 4, margin: '10px 0 22px' }}
          >
            <TabButton label="Basic Details" active={tab === 'basic'} onClick={() => setTab('basic')} />
            <TabButton label="Subscription" active={tab === 'subscription'} onClick={() => setTab('subscription')} />
            <TabButton label="Wallet" active={tab === 'wallet'} onClick={() => setTab('wallet')} />
            <TabButton label="Tickets" active={tab === 'tickets'} onClick={() => setTab('tickets')} />
          </div>

          {tab === 'basic' && (
            <>
              <div style={{ ...headingStyle, marginBottom: 15 }}>Basic Details</div>
              <BasicDetailsForm customer={customer} />

              <div className="d-flex justify-content-between align-items-center" style={{ margin: '30px 0 15px' }}>
                <div className="d-flex align-items-baseline" style={{ gap: 15 }}>
                  <span style={headingStyle}>Addresses</span>
                  <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#000' }}>{addresses.length} Found</span>
                </div>
                <div className="d-flex align-items-center" style={{ gap: 15 }}>
                  <div className="d-flex" style={{ background: '#D2D2D2', borderRadius: 5, padding: 2, gap: 2 }}>
                    <TabButton label="Active" active={!showArchived} onClick={() => setShowArchived(false)} />
                    <TabButton label="Archive" active={showArchived} onClick={() => setShowArchived(true)} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddingAddress(true)}
                    style={{
                      background: '#181818',
                      color: '#FFF',
                      border: 'none',
                      borderRadius: 5,
                      padding: '6px 12px',
                      fontSize: 10,
                      fontWeight: 600,
                      letterSpacing: '-0.03em',
                    }}
                  >
                    Add New
                  </button>
                </div>
              </div>

              <div className="d-flex flex-column" style={{ gap: 16 }}>
                {addresses.map((address) => (
                  <AddressRow
                    key={address.id}
                    address={address}
                    actions={
                      showArchived
                        ? [{ label: 'Restore', onSelect: () => handleRestore(address.id) }]
                        : [
                            { label: 'Edit', onSelect: () => setEditingAddressId(address.id) },
                            // Soft delete: the address moves to the Archive list, where it can be restored
                            { label: 'Delete', onSelect: () => handleArchive(address.id) },
                          ]
                    }
                  />
                ))}
                {addresses.length === 0 && (
                  <div style={mutedStyle}>{showArchived ? 'No archived addresses.' : 'No active addresses.'}</div>
                )}
              </div>
            </>
          )}

          {tab === 'subscription' && <div style={mutedStyle}>Subscription details coming soon.</div>}

          {tab === 'wallet' && (
            <div>
              <div style={{ ...headingStyle, marginBottom: 10 }}>Wallet Balance</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: customer.walletBalance >= 0 ? '#0C8D6E' : '#E53935' }}>
                {formatCurrency(customer.walletBalance)}
              </div>
              <div style={{ ...mutedStyle, marginTop: 8 }}>Transaction history coming soon.</div>
            </div>
          )}

          {tab === 'tickets' && <div style={mutedStyle}>This customer&apos;s tickets coming soon.</div>}
        </div>
      </main>

      {addingAddress && (
        <AddressMapModal
          initial={{}}
          saving={savingAddress}
          onSave={handleSaveNewAddress}
          onCancel={() => setAddingAddress(false)}
        />
      )}

      {editingAddressId && (
        <AddressMapModal
          initial={customer.addresses.find((a) => a.id === editingAddressId) ?? {}}
          saving={savingAddress}
          onSave={(input) => handleSaveEditedAddress(editingAddressId, input)}
          onDelete={() => {
            handleArchive(editingAddressId);
            setEditingAddressId(null);
          }}
          onCancel={() => setEditingAddressId(null)}
        />
      )}
    </div>
  );
}
