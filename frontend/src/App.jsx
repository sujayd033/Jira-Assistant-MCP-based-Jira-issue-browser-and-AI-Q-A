import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Inspection from './pages/Inspection.jsx'
import LiveInspection from './pages/LiveInspection.jsx'
import History from './pages/History.jsx'
import Reports from './pages/Reports.jsx'

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'inspection', element: <Inspection /> },
      { path: 'live', element: <LiveInspection /> },
      { path: 'history', element: <History /> },
      { path: 'reports', element: <Reports /> },
    ],
  },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
