import { useState } from 'react'
import Dashboard from './components/Dashboard'
import LoginPage from './components/LoginPage'

function App() {
  const [userEmail, setUserEmail] = useState('')

  if (userEmail) {
    return <Dashboard email={userEmail} onSignOut={() => setUserEmail('')} />
  }

  return <LoginPage onLogin={setUserEmail} />
}

export default App
