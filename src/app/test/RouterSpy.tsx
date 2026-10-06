import { useEffect } from 'react'
import { useLocation, useNavigate, type Location, type NavigateFunction } from 'react-router'

/** Where `RouterSpy` records the router's current location and navigate function. */
export interface RouterRecord {
  location?: Location
  navigate?: NavigateFunction
}

/** Records the location and `navigate` of the router it sits in, after each render, for tests to read. */
export function RouterSpy({ record }: { readonly record: RouterRecord }) {
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    Object.assign(record, { location, navigate })
  }, [record, location, navigate])
  return null
}
