import { useState } from 'react'
import LoginPage from './components/LoginPage'
import TaxEaseWorkspace from './components/TaxEaseWorkspace'

function App() {
  const [loginData, setLoginData] = useState(null)

  if (loginData) {
    return (
      <TaxEaseWorkspace
        email={loginData.email}
        taxpayer={loginData.taxpayer}
        apiDocuments={loginData.documents}
        apiExtractedFields={loginData.extractedFields}
        onSignOut={() => setLoginData(null)}
      />
    )
  }

  return <LoginPage onLogin={setLoginData} />
}

export default App
