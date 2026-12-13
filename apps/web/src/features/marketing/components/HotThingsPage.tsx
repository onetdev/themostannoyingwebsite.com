'use client';

import { Icon, PageHeadline } from '@maw/ui-lib';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useLocaleResource } from '@/hooks';
import { LANGUAGE_NATIVE_NAME_MAP } from '@/i18n/language-native-name-map';
import { useAppConfigContext, useLogger } from '@/platform/react';
import { ShareButton } from '@/platform/share/components';

export function HotThingsPage() {
  const config = useAppConfigContext();
  const { resolve } = useLocaleResource();
  const logger = useLogger('hot-things-page');
  const [isCapable, setIsCapable] = useState(false);
  const t = useTranslations();
  const locale = useLocale() as AppSupportedLocale;
  const [_devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [stream, setStream] = useState<MediaStream>();
  const playerRef = useRef<HTMLVideoElement>(null);
  const [isDisallowed, setIsDisallowed] = useState(false);

  const videoConstraints = {
    width: {
      ideal: 1920,
      max: 2560,
    },
    height: {
      ideal: 1080,
      max: 1440,
    },
    facingMode: 'user',
  };

  const startStream = async (constraints: MediaStreamConstraints) => {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    handleStream(stream);
  };

  const handleStream = (stream: MediaStream) => {
    if (!playerRef.current) {
      return;
    }

    playerRef.current.srcObject = stream;
    setStream(stream);
  };

  const onIntent = async () => {
    if (!isCapable) {
      return;
    }

    try {
      await navigator.mediaDevices.getUserMedia({ video: true });
      setDevices((await navigator.mediaDevices.enumerateDevices()) || []);
      startStream({ video: videoConstraints });
    } catch (err) {
      logger.warn('Error accessing media devices.', err);
      setIsDisallowed(true);
    }
  };

  useEffect(() => {
    setIsCapable(
      'mediaDevices' in navigator && 'getUserMedia' in navigator.mediaDevices,
    );
    return () =>
      stream?.getTracks().forEach((track) => {
        track.stop();
      });
  }, [stream]);

  const canPlayVideo = !isDisallowed && isCapable;

  return (
    <>
      <PageHeadline actions={<ShareButton section="content:hot-things" />}>
        {t('common.navigation.hotThings')}
      </PageHeadline>
      <div
        className="pb-16per9 relative overflow-hidden"
        data-track-section="content:hot-things"
      >
        <Image
          className="absolute h-auto w-full"
          src={config.marketing.assets.hotThings.placeholder}
          alt={t('marketing.hotThings.pictureOfYou')}
          width={1920}
          height={1080}
        />
        <video
          playsInline
          className="absolute top-1/2 left-1/2 w-full -translate-x-1/2 -translate-y-1/2"
          ref={playerRef}
          autoPlay
        >
          <track
            default
            kind="captions"
            srcLang={locale}
            src={resolve(config.marketing.assets.hotThings.vtt)}
            label={LANGUAGE_NATIVE_NAME_MAP[locale]}
          />
        </video>
        {canPlayVideo && (
          <button
            type="button"
            className="absolute top-1/2 left-1/2 translate-[-50%] cursor-pointer text-7xl"
            onClick={onIntent}
            hidden={Boolean(stream)}
            aria-label={t('marketing.hotThings.playVideo')}
            data-track="hot-things:play"
          >
            <Icon icon="play" />
          </button>
        )}
        {isDisallowed && (
          <div
            role="alert"
            className="text-error absolute top-1/2 left-1/2 translate-[-50%] text-7xl"
          >
            <Icon
              icon="failed"
              aria-label={t('marketing.hotThings.videoPlaybackFailed')}
            />
          </div>
        )}
      </div>
    </>
  );
}
