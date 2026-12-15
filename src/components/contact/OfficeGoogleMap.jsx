import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Lock, MapPin } from 'lucide-react';
import { SITE_INFO } from '../../data/content';

const OFFICE_COORDS = SITE_INFO.officeCoordinates || {
  lat: 18.50326,
  lng: 73.9252228,
};

let mapsScriptPromise = null;

function loadGoogleMapsScript(apiKey) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }
  if (mapsScriptPromise) {
    return mapsScriptPromise;
  }

  mapsScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps?.Map) {
        resolve(window.google.maps);
      } else {
        reject(new Error('Google Maps API loaded without Map constructor'));
      }
    };
    script.onerror = () => {
      mapsScriptPromise = null;
      reject(new Error('Failed to load Google Maps JavaScript API'));
    };
    document.head.appendChild(script);
  });

  return mapsScriptPromise;
}

export function OfficeGoogleMap() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const mapContainerRef = useRef(null);

  const [jsApiActive, setJsApiActive] = useState(Boolean(apiKey));
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [mapMobileInteractive, setMapMobileInteractive] = useState(false);

  // Initialize official Google Maps JavaScript API when VITE_GOOGLE_MAPS_API_KEY is configured
  useEffect(() => {
    if (!apiKey) {
      setJsApiActive(false);
      return undefined;
    }

    let cancelled = false;
    let mapInstance = null;

    loadGoogleMapsScript(apiKey)
      .then((maps) => {
        if (cancelled || !mapContainerRef.current) return;

        mapInstance = new maps.Map(mapContainerRef.current, {
          center: OFFICE_COORDS,
          zoom: 17,
          mapTypeId: 'roadmap',
          zoomControl: true,
          mapTypeControl: true,
          fullscreenControl: true,
          streetViewControl: false,
          gestureHandling: 'cooperative',
        });

        const marker = new maps.Marker({
          position: OFFICE_COORDS,
          map: mapInstance,
          title: 'LCAPTECH · Office No. 237, The Capital',
          animation: maps.Animation?.DROP,
        });

        const infoWindow = new maps.InfoWindow({
          content: `
            <div style="font-family: Inter, system-ui, sans-serif; padding: 2px 4px; max-width: 240px;">
              <p style="margin: 0 0 3px; font-weight: 700; font-size: 13px; color: #0F172A;">LCAPTECH</p>
              <p style="margin: 0; font-size: 11.5px; line-height: 1.45; color: #475569;">
                Office No. 237, The Capital, Pune – Solapur Road, near J Wing, Magarpatta Annexe, Hadapsar, Pune 411028
              </p>
            </div>
          `,
        });

        infoWindow.open({ anchor: marker, map: mapInstance });
        marker.addListener('click', () => {
          infoWindow.open({ anchor: marker, map: mapInstance });
        });

        setMapLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          // Fall back cleanly to coordinate-pinned Google Maps embed
          setJsApiActive(false);
          setMapLoaded(false);
        }
      });

    return () => {
      cancelled = true;
      mapInstance = null;
    };
  }, [apiKey]);

  // Fallback timeout for iframe loading
  useEffect(() => {
    if (jsApiActive || mapLoaded || mapError) return undefined;
    const timer = window.setTimeout(() => {
      setMapError(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [jsApiActive, mapLoaded, mapError]);

  return (
    <div className="relative flex-1 min-h-[250px] sm:min-h-[270px] rounded-2xl overflow-hidden border border-[#DBEAFE] bg-[#F8FAFC] shadow-2xs">
      {!mapLoaded && !mapError && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#F8FAFC] to-[#EFF6FF] text-xs font-medium text-[#64748B]"
        >
          <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
          <span>Loading interactive map...</span>
        </div>
      )}

      {mapError ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-5 text-center bg-gradient-to-br from-[#F8FAFC] to-[#EFF6FF]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#DBEAFE] text-[#1D4ED8] shadow-2xs">
            <MapPin className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-xs">
            <p className="text-xs font-bold text-[#0F172A]">
              LCAPTECH · Office No. 237, The Capital
            </p>
            <p className="text-[11.5px] text-[#475569] leading-snug">
              Pune – Solapur Road, near J Wing, Magarpatta Annexe, Hadapsar, Pune 411028
            </p>
          </div>
          <a
            href={SITE_INFO.mapExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
          >
            <span>Open in Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      ) : jsApiActive ? (
        <div
          ref={mapContainerRef}
          aria-label="Interactive Google Map showing LCAPTECH at Office No. 237, The Capital, Hadapsar, Pune"
          className="w-full h-full min-h-[250px] sm:min-h-[270px]"
        />
      ) : (
        <>
          <iframe
            title="LCAPTECH Head Office Location — The Capital, Hadapsar, Pune"
            src={SITE_INFO.mapEmbedUrl}
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
            onLoad={() => setMapLoaded(true)}
            onError={() => setMapError(true)}
            className={`w-full h-full min-h-[250px] sm:min-h-[270px] border-0 block transition-opacity duration-300 ${
              mapLoaded ? 'opacity-100' : 'opacity-0'
            } ${
              mapMobileInteractive
                ? 'pointer-events-auto'
                : 'pointer-events-none md:pointer-events-auto'
            }`}
          />

          {/* Mobile scroll-protection overlay & toggle */}
          <div className="md:hidden">
            {!mapMobileInteractive ? (
              <button
                type="button"
                onClick={() => setMapMobileInteractive(true)}
                className="absolute inset-0 z-10 flex items-end justify-center pb-3 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                aria-label="Tap to zoom and explore map"
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-[#BFDBFE] px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8] shadow-sm">
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  <span>Tap to zoom &amp; explore map</span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMapMobileInteractive(false)}
                className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#CBD5E1] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] shadow-sm"
              >
                <Lock className="w-3 h-3 text-[#1D4ED8]" aria-hidden="true" />
                <span>Lock scroll</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
