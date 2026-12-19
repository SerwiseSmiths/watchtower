'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { shrinkImage } from '@/lib/images/shrink';
import { updateCustomerAction } from './actions';
import { FaceIcon } from './icons';

/** Customer photo (or the default face) with the yellow "+" that uploads a new one. */
export default function ProfilePhoto({ customerId, name, avatar }: { customerId: string; name: string; avatar: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const { base64, mimeType } = await shrinkImage(file);
      await updateCustomerAction(customerId, { imageBase64: base64, imageMimeType: mimeType });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload the photo');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="d-flex align-items-center" style={{ gap: 12 }}>
      <div style={{ position: 'relative', width: 50, height: 50, marginLeft: 5 }}>
        <span
          className="d-flex align-items-center justify-content-center"
          style={{
            width: 50,
            height: 50,
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '1px solid #000',
            overflow: 'hidden',
            opacity: uploading ? 0.5 : 1,
          }}
        >
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <FaceIcon />
          )}
        </span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          aria-label="Upload profile picture"
          title="Upload profile picture"
          className="d-flex align-items-center justify-content-center"
          style={{
            position: 'absolute',
            right: -4,
            bottom: 0,
            width: 16,
            height: 16,
            padding: 0,
            borderRadius: '50%',
            background: '#FFC830',
            border: '0.75px solid #96761F',
          }}
        >
          <svg width="7" height="7" viewBox="0 0 7 7" fill="none" aria-hidden="true">
            <path d="M3.5 .5v6M.5 3.5h6" stroke="#000" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          aria-label="Profile picture file"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // so picking the same file again still fires
            if (file) upload(file);
          }}
        />
      </div>
      {(uploading || error) && (
        <span role="status" style={{ fontSize: 12, fontWeight: 600, color: error ? '#E53935' : '#454545' }}>
          {error ?? 'Uploading…'}
        </span>
      )}
    </div>
  );
}
