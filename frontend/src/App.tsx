import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Workspace from './pages/Workspace'
import History from './pages/History'
import TaskDetail from './pages/TaskDetail'
import Tools from './pages/Tools'
import Settings from './pages/Settings'

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'workspace', element: <Workspace /> },
      { path: 'history', element: <History /> },
      { path: 'history/:id', element: <TaskDetail /> },
      { path: 'tools', element: <Tools /> },
      { path: 'settings', element: <Settings /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
