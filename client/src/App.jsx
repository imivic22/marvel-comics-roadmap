import { Routes, Route, Navigate } from 'react-router-dom';
import FrontDoor from './pages/FrontDoor.jsx';
import Road from './pages/Road.jsx';
import FeedbackDesk from './components/FeedbackDesk.jsx';
import Footer from './components/Footer.jsx';

export default function App() {
  return (
    <div className="wrap">
      <Routes>
        <Route path="/" element={<FrontDoor />} />
        <Route path="/road" element={<Road />} />
        <Route path="/road/:laneId" element={<Road />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <FeedbackDesk />
      <Footer />
    </div>
  );
}
