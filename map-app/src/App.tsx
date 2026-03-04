import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import './App.css'

const MAP_CENTER: [number, number] = [-74.2719, 40.7282] // 07040 - Maplewood, NJ
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

// Approximate bounds for Maplewood (07040) to fit on load
const MAP_BOUNDS: mapboxgl.LngLatBoundsLike = [
  [-74.29, 40.718],
  [-74.255, 40.744],
]

// Nearby search configuration for restaurants
const RESTAURANTS_CENTER = {
  lat: 40.7312,
  lng: -74.2732,
}
const RESTAURANTS_RADIUS_METERS = 2000

function App() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return
    let disposed = false
    const abortController = new AbortController()

    if (!MAPBOX_TOKEN) {
      // eslint-disable-next-line no-console
      console.error('Missing Mapbox token. Set VITE_MAPBOX_ACCESS_TOKEN in your environment.')
      return
    }

    mapboxgl.accessToken = MAPBOX_TOKEN

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/navigation-night-v1',
      center: MAP_CENTER,
      zoom: 13,
      pitch: 0,
      bearing: 0,
      antialias: true,
    })

    mapRef.current = map

    // Keep the map in a flat, top-down orientation
    map.dragRotate.disable()
    map.touchZoomRotate.disableRotation()

    map.addControl(new mapboxgl.NavigationControl(), 'top-right')
    map.addControl(new mapboxgl.FullscreenControl(), 'top-right')
    map.addControl(
      new mapboxgl.ScaleControl({
        maxWidth: 120,
        unit: 'imperial',
      }),
    )

    const restaurantMarkers: mapboxgl.Marker[] = []
    const restaurantPopups: mapboxgl.Popup[] = []

    const fetchRestaurants = async () => {
      try {
        if (disposed) return
        const params = new URLSearchParams({
          lat: RESTAURANTS_CENTER.lat.toString(),
          lng: RESTAURANTS_CENTER.lng.toString(),
          radius: RESTAURANTS_RADIUS_METERS.toString(),
        })

        const response = await fetch(
          `${API_BASE_URL}/api/restaurants?${params.toString()}`,
          { signal: abortController.signal },
        )

        if (!response.ok) {
          // eslint-disable-next-line no-console
          console.error('Failed to fetch restaurants from backend', response.statusText)
          return
        }

        const data = (await response.json()) as {
          results?: {
            place_id?: string
            name?: string
            vicinity?: string
            formatted_address?: string
            rating?: number
            geometry?: { location?: { lat?: number; lng?: number } }
          }[]
        }

        const results = data.results ?? []

        results.forEach((place) => {
          if (disposed) return
          const lat = place.geometry?.location?.lat
          const lng = place.geometry?.location?.lng
          if (typeof lat !== 'number' || typeof lng !== 'number') return

          const name = place.name ?? 'Unnamed restaurant'
          const address =
            place.formatted_address ?? place.vicinity ?? 'Address not available'
          const rating = place.rating

          const popupContent = `
            <div style="
              font-family: system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
              font-size: 13px;
              color: #1e90ff;
              padding: 8px 10px;
              background-color: #000000;
              border-radius: 10px;
              border: 1px solid #1e3a5f;
            ">
              <div style="font-weight: 600; margin-bottom: 2px; color: #00aaff;">${name}</div>
              <div style="opacity: 0.9; margin-bottom: 2px;">${address}</div>
              ${
                typeof rating === 'number'
                  ? `<div style="margin-top: 4px; color: #1e90ff;">★ ${rating.toFixed(1)}</div>`
                  : ''
              }
            </div>
          `

          const popup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
            offset: 16,
            maxWidth: '260px',
          }).setHTML(popupContent)

          const marker = new mapboxgl.Marker({
            color: '#1e90ff',
          })
            .setLngLat([lng, lat])
            .addTo(map)

          const element = marker.getElement()

          const showPopup = () => {
            popup.setLngLat([lng, lat]).addTo(map)
          }

          const hidePopup = () => {
            popup.remove()
          }

          element.addEventListener('mouseenter', showPopup)
          element.addEventListener('mouseleave', hidePopup)

          restaurantMarkers.push(marker)
          restaurantPopups.push(popup)
        })
      } catch (error) {
        if (abortController.signal.aborted) return
        // eslint-disable-next-line no-console
        console.error('Error fetching restaurants from backend', error)
      }
    }

    // Fit Maplewood (07040) and load markers after map is ready
    map.on('load', () => {
      map.fitBounds(MAP_BOUNDS, {
        padding: 80,
        duration: 1200,
        pitch: 0,
        bearing: 0,
      })
      void fetchRestaurants()
    })

    return () => {
      disposed = true
      abortController.abort()
      restaurantMarkers.forEach((marker) => marker.remove())
      restaurantPopups.forEach((popup) => popup.remove())
      map.remove()
      mapRef.current = null
    }
  }, [])

  return (
    <div className="app-root">
      <div ref={mapContainerRef} className="map-container" />
      <div className="map-overlay">
        <div className="overlay-title">Crunchdime • 07040</div>
        <div className="overlay-subtitle">Maplewood, New Jersey</div>
        <div className="overlay-meta">
          <span className="dot" />
          <span>Mapbox GL JS • Dark mode</span>
        </div>
      </div>
    </div>
  )
}

export default App
