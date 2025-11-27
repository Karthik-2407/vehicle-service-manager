const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const app = express();

app.use(cors());
app.use(bodyParser.json());

// serve frontend files from project root
app.use(express.static(path.join(__dirname, '..')));

// in-memory data
let vehicles = [
  { id: 'veh_1', owner: 'Alice', model: 'Honda City', reg: 'MH12AB1234', lastService:'2025-10-01', interval:6 }
];
let bookings = [
  { id:'book_1', vehicleId:'veh_1', date:'2025-12-05', type:'Maintenance', notes:'Oil change' }
];

// Vehicles
app.get('/api/vehicles', (req,res)=> res.json(vehicles));
app.post('/api/vehicles', (req,res)=>{ const v=req.body; vehicles.unshift(v); res.json(v); });
app.patch('/api/vehicles/:id', (req,res)=>{ const id=req.params.id; vehicles = vehicles.map(v=> v.id===id? {...v,...req.body}:v); res.json(vehicles.find(v=>v.id===id)); });
app.delete('/api/vehicles/:id', (req,res)=>{ const id=req.params.id; vehicles = vehicles.filter(v=>v.id!==id); bookings = bookings.filter(b=> b.vehicleId!==id); res.json({deleted:id}); });

// Bookings
app.get('/api/bookings', (req,res)=> res.json(bookings));
app.post('/api/bookings', (req,res)=>{ const b=req.body; bookings.unshift(b); res.json(b); });
app.patch('/api/bookings/:id', (req,res)=>{ const id=req.params.id; bookings = bookings.map(b=> b.id===id? {...b,...req.body}:b); res.json(bookings.find(b=>b.id===id)); });
app.delete('/api/bookings/:id', (req,res)=>{ const id=req.params.id; bookings = bookings.filter(b=>b.id!==id); res.json({deleted:id}); });

// serve index.html for other routes (SPA)
app.get('*', (req,res)=> {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log(`Mock API + static server listening on http://localhost:${PORT}`));
