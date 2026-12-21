import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Elemento raiz do aplicativo não encontrado.')

createRoot(root).render(createElement(StrictMode, null, createElement(App)))
