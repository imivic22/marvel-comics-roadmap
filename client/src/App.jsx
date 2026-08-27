import { useState, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import FrontDoor from './pages/FrontDoor.jsx';
import Road from './pages/Road.jsx';
import FeedbackDesk from './components/FeedbackDesk.jsx';
import Footer from './components/Footer.jsx';
import { FeedbackContext } from './feedbackContext.js';

export default function App() {
  // Per-issue flag buttons prefill + open the desk through this context.
  const [prefill, setPrefill] = useState('');
  const openFeedback = useCallback((issueDisplay) => setPrefill(issueDisplay || ' '), []);

  return (
    <FeedbackContext.Provider value={openFeedback}>
      <div className="wrap">
        <Routes>
          <Route path="/" element={<FrontDoor />} />
          <Route path="/road" element={<Road />} />
          <Route path="/road/:laneId" element={<Road />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <FeedbackDesk prefillRef={prefill} onConsumedPrefill={() => setPrefill('')} />
        <Footer />
      </div>
    </FeedbackContext.Provider>
  );
}
