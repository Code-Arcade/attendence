import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import {
  LogIn,
  LogOut,
  MapPin,
  Clock,
  History,
  Calendar as CalendarIcon,
  CheckCircle2,
  Navigation
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import './App.css';

const ATTENDANCE_KEY = 'attendance_logs';
const STATUS_KEY = 'attendance_status';

function App() {
  const [logs, setLogs] = useState([]);
  const [currentStatus, setCurrentStatus] = useState('OUT'); // 'IN' or 'OUT'
  const [currentTime, setCurrentTime] = useState(new Date());
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load initial data from localStorage
  useEffect(() => {
    const savedLogs = localStorage.getItem(ATTENDANCE_KEY);
    const savedStatus = localStorage.getItem(STATUS_KEY);

    if (savedLogs) setLogs(JSON.parse(savedLogs));
    if (savedStatus) setCurrentStatus(savedStatus);
  }, []);

  // Save to localStorage when state changes
  useEffect(() => {
    localStorage.setItem(ATTENDANCE_KEY, JSON.stringify(logs));
    localStorage.setItem(STATUS_KEY, currentStatus);
  }, [logs, currentStatus]);

  const getAddressFromCoords = async (lat, lon) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
        {
          headers: {
            'Accept-Language': 'en-US,en;q=0.5'
          }
        }
      );
      const data = await response.json();
      const addr = data.address || {};
      const parts = [];

      // 1. House Number / Building
      if (addr.house_number) parts.push(addr.house_number);
      else if (addr.building) parts.push(addr.building);

      // 2. Street / Road
      if (addr.road) parts.push(addr.road);
      else if (addr.pedestrian) parts.push(addr.pedestrian);

      // 3. Suburb / Area / Local Place
      const area = addr.suburb || addr.neighbourhood || addr.city_district || addr.village;
      if (area) parts.push(area);

      // 4. District / County
      if (addr.county) parts.push(addr.county);

      // 5. City & State
      const city = addr.city || addr.town;
      if (city) parts.push(city);
      if (addr.state) parts.push(addr.state);

      // 6. Postcode
      if (addr.postcode) parts.push(addr.postcode);

      // If we have enough components for a meaningful address
      if (parts.length >= 2) {
        return parts.join(', ');
      }

      return data.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    }
  };

  const handleAttendance = async (type) => {
    if (loading) return;

    setLoading(true);
    setLoadingText('Verifying location...');

    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        console.log(`Location accuracy: ${accuracy} meters`);

        setLoadingText('Fetching precise address...');

        const address = await getAddressFromCoords(latitude, longitude);

        const newLog = {
          id: Date.now(),
          type,
          timestamp: new Date().toISOString(),
          location: {
            lat: latitude,
            lng: longitude,
            address,
            accuracy: Math.round(accuracy)
          }
        };

        setLogs(prev => [newLog, ...prev]);
        setCurrentStatus(type === 'IN' ? 'IN' : 'OUT');
        setLoading(false);

        if (type === 'IN') {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#10b981', '#6366f1', '#ffffff']
          });
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
        let msg = 'Failed to get location.';
        if (error.code === 1) msg = 'Location access denied. Please allow location permissions in your browser settings to take attendance.';
        else if (error.code === 2) msg = 'Location unavailable. Please check your network or GPS.';
        else if (error.code === 3) msg = 'Location request timed out. Please try again.';

        alert(msg);
        setLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  const clearHistory = () => {
    if (window.confirm('Are you sure you want to clear all history?')) {
      setLogs([]);
      // We don't reset status as that might lead to inconsistencies
    }
  };

  return (
    <div className="app-container">
      <header>
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1>Attend<span className="text-gradient-primary">Ease</span></h1>
          <p style={{ opacity: 0.6, fontSize: '1.1rem' }}>Smart Attendance Tracking System</p>
        </motion.div>
      </header>

      <motion.div
        className="status-card glass-panel"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {loading && (
          <div className="loading-overlay">
            <div className="spinner"></div>
            <p style={{ marginTop: '1rem', fontWeight: 500 }}>{loadingText}</p>
          </div>
        )}

        <div className="active-status-container">
          <div className={`active-status ${currentStatus === 'IN' ? 'status-in' : 'status-out'}`}>
            <div className={currentStatus === 'IN' ? 'pulse' : ''}></div>
            {currentStatus === 'IN' ? 'Currently Timed In' : 'Currently Timed Out'}
          </div>
        </div>

        <div className="location-context">
          {!loading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.85rem', opacity: 0.6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                <Navigation size={14} />
                Location precision:
                <span style={{
                  fontWeight: 600,
                  color: logs[0]?.location?.accuracy < 50 ? '#10b981' : '#f59e0b'
                }}>
                  {logs[0]?.location?.accuracy ? `±${logs[0].location.accuracy}m` : 'Detecting...'}
                </span>
              </div>
              {logs[0]?.location?.accuracy > 100 && (
                <div style={{ fontSize: '0.75rem', color: '#f59e0b', padding: '8px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.1)' }}>
                  ⚠️ Using Internet IP for location. For <b>exact</b> house address, please use a Mobile Phone.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="clock-section">
          <div className="date-display">
            {format(currentTime, 'EEEE, MMMM do yyyy')}
          </div>
          <div className="time-display">
            {format(currentTime, 'HH:mm:ss')}
          </div>
        </div>

        <div className="action-buttons">
          <button
            className="btn-main btn-in"
            onClick={() => handleAttendance('IN')}
            disabled={currentStatus === 'IN' || loading}
          >
            <LogIn size={20} />
            Time In
          </button>

          <button
            className="btn-main btn-out"
            onClick={() => handleAttendance('OUT')}
            disabled={currentStatus === 'OUT' || loading}
          >
            <LogOut size={20} />
            Time Out
          </button>
        </div>
      </motion.div>

      <motion.div
        className="history-card glass-panel"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4 }}
      >
        <div className="history-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: 0, fontSize: '1.5rem' }}>
            <History size={24} className="text-gradient-primary" />
            Recent Logs
          </h2>
          {logs.length > 0 && (
            <button
              onClick={clearHistory}
              style={{ background: 'transparent', border: 'none', opacity: 0.4, cursor: 'pointer', fontSize: '0.875rem' }}
            >
              Clear History
            </button>
          )}
        </div>

        <div className="history-list">
          <AnimatePresence initial={false}>
            {logs.length === 0 ? (
              <div className="empty-state">
                <Clock size={48} style={{ marginBottom: '1rem' }} />
                <p>No attendance logs found yet.</p>
              </div>
            ) : (
              logs.map((log) => (
                <motion.div
                  key={log.id}
                  className="history-item"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <div className="history-item-top">
                    <span className={`log-type ${log.type === 'IN' ? 'text-gradient-secondary' : 'error-text'}`}
                      style={{ color: log.type === 'OUT' ? '#ef4444' : '' }}>
                      {log.type === 'IN' ? 'TIMED IN' : 'TIMED OUT'}
                    </span>
                    <span className="log-time">
                      {format(new Date(log.timestamp), 'MMM dd, HH:mm:ss')}
                    </span>
                  </div>

                  <div className="location-info">
                    <MapPin size={14} color="#6366f1" />
                    <span>{log.location.address}</span>
                  </div>

                  <div className="mini-map" style={{ width: '100%', height: '120px', borderRadius: '12px', overflow: 'hidden', marginTop: '0.5rem', border: '1px solid rgba(255,255,255,0.1)' }}>
                    <iframe
                      width="100%"
                      height="100%"
                      frameBorder="0"
                      scrolling="no"
                      marginHeight="0"
                      marginWidth="0"
                      src={`https://maps.google.com/maps?q=${log.location.lat},${log.location.lng}&z=15&output=embed`}
                    ></iframe>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem', opacity: 0.4 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Navigation size={10} />
                        {log.location.lat.toFixed(6)}, {log.location.lng.toFixed(6)}
                        {log.location.accuracy && (
                          <span style={{ marginLeft: '0.5rem', padding: '0 4px', borderRadius: '4px', background: log.location.accuracy < 50 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)', color: log.location.accuracy < 50 ? '#10b981' : '#f59e0b' }}>
                            ±{log.location.accuracy}m
                          </span>
                        )}
                      </span>
                    </div>
                    <a
                      href={`https://www.google.com/maps?q=${log.location.lat},${log.location.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.75rem', color: '#6366f1', textDecoration: 'none', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      Open in Maps <LogOut size={10} />
                    </a>
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <footer style={{ marginTop: '2rem', opacity: 0.4, fontSize: '0.875rem' }}>
        &copy; {new Date().getFullYear()} AttendEase Attendance Management
      </footer>
    </div>
  );
}

export default App;
