import { createContext, useContext } from 'react'

// Header surfaces must expose the same image painted by their PageContent.
export const PageBackgroundContext = createContext(false)
export const usePageBackground = () => useContext(PageBackgroundContext)
