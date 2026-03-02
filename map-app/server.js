import express from 'express'
import fetch from 'node-fetch'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const app = express()
const PORT = process.env.PORT || 3001

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*')
  res.header('Access-Control-Allow-Methods', 'GET,OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') {
    res.sendStatus(204)
    return
  }
  next()
})

app.get('/api/restaurants', async (req, res) => {
  const apiKey =
    process.env.VITE_GOOGLE_PLACES_KEY || process.env.VITE_GOOGLE_PLACES_API_KEY

  if (!apiKey) {
    res.status(500).json({ error: 'Missing VITE_GOOGLE_PLACES_KEY in environment' })
    return
  }

  const lat = req.query.lat || '40.7312'
  const lng = req.query.lng || '-74.2732'
  const radius = req.query.radius || '2000'

  const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json')
  url.searchParams.set('location', `${lat},${lng}`)
  url.searchParams.set('radius', String(radius))
  url.searchParams.set('type', 'restaurant')
  url.searchParams.set('key', apiKey)

  try {
    const response = await fetch(url.toString())
    if (!response.ok) {
      const text = await response.text()
      res.status(response.status).json({ error: 'Places API error', details: text })
      return
    }

    const data = await response.json()
    res.json(data)
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error calling Google Places Nearby Search:', error)
    res.status(500).json({ error: 'Failed to contact Places API' })
  }
})

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${PORT}`)
})

