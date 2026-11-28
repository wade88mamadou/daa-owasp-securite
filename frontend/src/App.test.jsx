import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.jsx'

describe('App', () => {
  afterEach(() => vi.restoreAllMocks())

  it("indique que l'API est disponible", async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ status: 'UP' }),
    })
    render(<App />)
    expect(await screen.findByText('API disponible')).toBeTruthy()
  })

  it("signale une API injoignable", async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('down'))
    render(<App />)
    expect(await screen.findByText('API injoignable')).toBeTruthy()
  })
})
