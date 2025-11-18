// frontend/src/components/Dashboard.js
import React, { useState, useEffect } from 'react';
import './Dashboard.css';

function Dashboard({ user, onLogout }) {
  const [sensorStates, setSensorStates] = useState({
    small: { status: 'Inactive', detecting: false },
    medium: { status: 'Inactive', detecting: false },
    large: { status: 'Inactive', detecting: false }
  });
  const [detectedSize, setDetectedSize] = useState('N/A');
  const [ws, setWs] = useState(null);

  const activateMotor = (sizeCode) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      const command = {
        command: sizeCode === 1 ? 'open_small' : sizeCode === 2 ? 'open_medium' : 'open_large'
      };
      ws.send(JSON.stringify(command));
      console.log(`Activated motor for size ${sizeCode}`);
    } else {
      console.error('WebSocket is not connected');
    }
  };

  useEffect(() => {
    // Create WebSocket connection
    // For development: ws://localhost:5000
    // For production on Render: Use REACT_APP_WS_URL environment variable
    let wsUrl;
    
    if (process.env.NODE_ENV === 'production' && process.env.REACT_APP_WS_URL) {
      // Production: use the environment variable (your Render backend domain)
      wsUrl = process.env.REACT_APP_WS_URL;
    } else if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      // Development: use localhost
      wsUrl = `ws://localhost:5000`;
    } else {
      // Fallback: use same hostname as frontend
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocol}//${window.location.host}`;
    }

    console.log('Connecting to WebSocket at:', wsUrl);
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log('Connected to ESP32');
      setWs(ws);
      setSensorStates(prev => ({
        small: { ...prev.small, status: 'Active' },
        medium: { ...prev.medium, status: 'Active' },
        large: { ...prev.large, status: 'Active' }
      }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        // If message is broadcasted status from backend: { type: 'status', data: {...} }
        const payload = msg.type === 'status' && msg.data ? msg.data : msg;

        // payload may either be the backend DB shape (sensorReadings.small) or the ESP sketch flat shape (small)
        const smallDetect = payload.sensorReadings ? !!payload.sensorReadings.small : !!payload.small;
        const mediumDetect = payload.sensorReadings ? !!payload.sensorReadings.medium : !!payload.medium;
        const largeDetect = payload.sensorReadings ? !!payload.sensorReadings.large : !!payload.large;

        // Update sensor states
        setSensorStates(prev => ({
          small: { ...prev.small, detecting: smallDetect },
          medium: { ...prev.medium, detecting: mediumDetect },
          large: { ...prev.large, detecting: largeDetect }
        }));

        // Determine detected size - payload may provide numeric detectedSize or string label
        let detected = 'N/A';
        const detectedSize = payload.detectedSize || payload.lastDetectedSize || payload.sizeDetected || payload.size || payload.sizeDetected;
        if (typeof detectedSize === 'number') {
          if (detectedSize === 1) detected = 'SMALL';
          else if (detectedSize === 2) detected = 'MEDIUM';
          else if (detectedSize === 3) detected = 'LARGE';
        } else if (typeof detectedSize === 'string') {
          detected = detectedSize;
        }

        setDetectedSize(detected);

        // Sorting statistics section removed - can be re-added when ready for production testing
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('Disconnected from ESP32');
      setSensorStates(prev => ({
        small: { ...prev.small, status: 'Inactive' },
        medium: { ...prev.medium, status: 'Inactive' },
        large: { ...prev.large, status: 'Inactive' }
      }));
    };

    // Cleanup on unmount
    return () => {
      ws.close();
    };
  }, []);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>Automated Carabao Mango Sorting System</h1>
          <div className="user-section">
            <span className="user-name">Welcome, {user.name}!</span>
            <button className="logout-button" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="welcome-card">
          <h2>Welcome to the Dashboard</h2>
          <p>You are successfully logged in to the Automated Carabao Mango Sorting System.</p>
          <div className="user-info">
            <p><strong>Name:</strong> {user.name}</p>
            <p><strong>Email:</strong> {user.email}</p>
          </div>
        </div>
      </main>
      <section className="sensor-status welcome-card">
        <h2>IR Sensor Status</h2>
        <div className="sensor-cards">
          {Object.entries(sensorStates).map(([size, state]) => (
            <div className={`sensor-card ${size}`} key={size}>
              <h3>{size.charAt(0).toUpperCase() + size.slice(1)} Mango Sensor</h3>
              <p>
                Detection Status: 
                <span className={`serial-monitor ${state.detecting ? 'detecting' : 'not-detecting'}`}>
                  {state.detecting ? 'Detecting' : 'Not Detecting'}
                </span>
              </p>
              <button
                className="motor-button"
                onClick={() => activateMotor(size === 'small' ? 1 : size === 'medium' ? 2 : 3)}
              >
                Activate {size.charAt(0).toUpperCase() + size.slice(1)} Motor
              </button>
            </div>
          ))}
        </div>
        <div className="size-card">
          <h3>Detected Mango Size</h3>
          <div className="size-display">{detectedSize}</div>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;