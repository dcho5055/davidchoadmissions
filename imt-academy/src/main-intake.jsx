import React from 'react'
import ReactDOM from 'react-dom/client'
import Intake from './Intake.jsx'
import { intakeEn, intakeKo } from './content/intake.js'
import '@fontsource/plus-jakarta-sans/700.css'
import './index.css'

const c = document.documentElement.lang === 'ko' ? intakeKo : intakeEn

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Intake c={c} />
  </React.StrictMode>,
)
