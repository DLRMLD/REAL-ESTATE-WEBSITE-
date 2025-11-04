// src/components/RoiPredictor.jsx
import React, { useEffect, useState } from 'react';
import Papa from 'papaparse';
import { SimpleLinearRegression } from 'ml-regression-simple-linear';
import { Line } from 'react-chartjs-2';
import 'chart.js/auto';
import './RoiPredictor.css';
import { Square } from 'lucide-react';

const RoiPredictor = () => {
  const [data, setData] = useState([]);
  const [localities, setLocalities] = useState([]);
  const [form, setForm] = useState({ locality: '', area: '', year: '' });
  const [result, setResult] = useState('');
  const [chartData, setChartData] = useState(null);

  // Load CSV on mount
  useEffect(() => {
    Papa.parse('/data/locality_price_yearly.csv', {
      download: true,
      header: true,
      dynamicTyping: true,
      complete: ({ data: rows }) => {
        console.log('CSV loaded, rows count:', rows.length);

        const cleanRows = rows.filter(r => r.locality && r.year && r.price);
        setData(cleanRows);

        const uniq = Array.from(new Set(cleanRows.map(r => r.locality))).sort();
        setLocalities(uniq);

        console.log('Available localities:', uniq);
      },
      error: (err) => {
        console.error('CSV load error:', err);
      }
    });
  }, []);

  const handleChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = e => {
    e.preventDefault();
    const { locality, area, year } = form;
    console.log('Form submitted:', form);

    if (!locality || !area || !year) {
      setResult('⚠️ Please fill out all fields.');
      setChartData(null);
      return;
    }

    const localData = data.filter(
      r => r.locality?.toLowerCase() === locality.toLowerCase()
    );
    console.log('Filtered local data:', localData);

    if (localData.length === 0) {
      setResult('⚠️ Locality not found in data.');
      setChartData(null);
      return;
    }

    const X = localData.map(r => r.year);
    const y = localData.map(r => r.price);
    const regression = new SimpleLinearRegression(X, y);

    const targetYear = parseInt(year, 10);
    if (targetYear < 2015) {
      setResult('⚠️ Target year should be 2015 or later.');
      setChartData(null);
      return;
    }

    const years = [];
    for (let yVal = 2015; yVal <= targetYear; yVal++) years.push(yVal);

    const prices = years.map(yVal => {
      const p = regression.predict(yVal);
      const noise = (Math.random() * 0.06 - 0.03) * p; // ±3% variation
      return p + noise;
    });

    const predictedPrice = regression.predict(targetYear);
    const price2025 = regression.predict(2025);
    const roi = (predictedPrice - price2025) * parseFloat(area);
    const roiMin = Math.floor(roi * 0.95);
    const roiMax = Math.ceil(roi * 1.05);

    setResult(
      `✅ Estimated ROI from 2025 to ${targetYear} for ${area} sq.ft: ₹${roiMin.toLocaleString()} – ₹${roiMax.toLocaleString()}`
    );

    setChartData({
      labels: years,
      datasets: [
        {
          label: `${locality} Price`,
          data: prices,
          borderColor: 'rgba(75,192,192,1)',
          backgroundColor: 'rgba(75,192,192,0.2)',
          tension: 0.2,
        }
      ]
    });
  };

  return (
    <div className="roi-predictor">
      <h2>🏠 Real Estate ROI Predictor</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Locality:</label>
          <select name="locality" value={form.locality} onChange={handleChange} required>
            <option value="">Select locality</option>
            {Array.isArray(localities) && localities.map(loc => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label>Area (sq.ft):</label>
          <input
            type="number"
            name="area"
            value={form.area}
            onChange={handleChange}
            required
          />
        </div>
        <div className="form-group">
          <label>Target Year:</label>
          <input
            type="number"
            name="year"
            value={form.year}
            onChange={handleChange}
            required
            min="2015"
          />
        </div>
        <button type="submit">Predict ROI</button>
      </form>

      {result && <p className="result"><strong>{result}</strong></p>}

      {chartData && (
        <Line
          data={chartData}
          options={{
            responsive: true,
            plugins: {
              legend: { display: true },
            },
            scales: {
              x: { title: { display: true, text: 'Year' } },
              y: { title: { display: true, text: 'Price per sq feet(₹)' } }
            }
          }}
        />
      )}
    </div>
  );
};

export default RoiPredictor;
