const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'submission-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  }
});

// In-memory storage for demo
let submissions = [];
let users = [
  {
    phone: '9876543210',
    name: 'Loan Officer',
    role: 'officer',
    created_at: new Date().toISOString()
  }
];

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Loan Verification API is running',
    timestamp: new Date().toISOString(),
    submissions_count: submissions.length,
    version: '1.0.0'
  });
});

// Submit loan verification data
app.post('/api/submissions', upload.single('image'), (req, res) => {
  try {
    console.log('📨 Received submission data:', {
      phone: req.body.phone_number,
      asset: req.body.asset_type,
      location: `${req.body.latitude}, ${req.body.longitude}`,
      timestamp: req.body.timestamp
    });

    if (req.file) {
      console.log('📸 Image received:', req.file.filename);
    }

    const submissionData = {
      id: req.body.id || 'sub-' + Date.now().toString(),
      user_phone: req.body.user_phone || req.body.phone_number,
      phone_number: req.body.phone_number,
      asset_type: req.body.asset_type,
      loan_amount: req.body.loan_amount ? parseFloat(req.body.loan_amount) : null,
      description: req.body.description || '',
      latitude: parseFloat(req.body.latitude),
      longitude: parseFloat(req.body.longitude),
      timestamp: req.body.timestamp || new Date().toISOString(),
      image_path: req.file ? `/uploads/${req.file.filename}` : null,
      synced: true,
      ai_verified: Math.random() > 0.3, // Mock AI verification (70% pass rate)
      officer_approved: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    submissions.push(submissionData);

    console.log('✅ Submission stored successfully:', {
      id: submissionData.id,
      ai_verified: submissionData.ai_verified,
      total_submissions: submissions.length
    });

    res.json({
      success: true,
      message: 'Submission received successfully',
      submission_id: submissionData.id,
      ai_verified: submissionData.ai_verified,
      total_submissions: submissions.length
    });

  } catch (error) {
    console.error('❌ Error processing submission:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing submission: ' + error.message
    });
  }
});

// Get all submissions (for officer view)
app.get('/api/submissions', (req, res) => {
  const { phone, status } = req.query;
  
  let filteredSubmissions = [...submissions];
  
  // Filter by phone number if provided
  if (phone) {
    filteredSubmissions = filteredSubmissions.filter(s => s.phone_number === phone);
  }
  
  // Filter by status if provided
  if (status) {
    switch (status) {
      case 'pending':
        filteredSubmissions = filteredSubmissions.filter(s => s.officer_approved === null);
        break;
      case 'approved':
        filteredSubmissions = filteredSubmissions.filter(s => s.officer_approved === true);
        break;
      case 'rejected':
        filteredSubmissions = filteredSubmissions.filter(s => s.officer_approved === false);
        break;
    }
  }

  res.json({
    success: true,
    submissions: filteredSubmissions,
    total: filteredSubmissions.length
  });
});

// Get specific submission
app.get('/api/submissions/:id', (req, res) => {
  const submission = submissions.find(s => s.id === req.params.id);
  
  if (!submission) {
    return res.status(404).json({
      success: false,
      message: 'Submission not found'
    });
  }

  res.json({
    success: true,
    submission
  });
});

// Get submission statistics
app.get('/api/stats', (req, res) => {
  const total = submissions.length;
  const approved = submissions.filter(s => s.officer_approved === true).length;
  const rejected = submissions.filter(s => s.officer_approved === false).length;
  const pending = submissions.filter(s => s.officer_approved === null).length;
  const ai_verified = submissions.filter(s => s.ai_verified).length;

  res.json({
    success: true,
    stats: {
      total,
      approved,
      rejected,
      pending,
      ai_verified,
      ai_rejected: total - ai_verified
    }
  });
});

// Approve a submission
app.patch('/api/submissions/:id/approve', (req, res) => {
  const submission = submissions.find(s => s.id === req.params.id);
  
  if (!submission) {
    return res.status(404).json({
      success: false,
      message: 'Submission not found'
    });
  }

  submission.officer_approved = true;
  submission.updated_at = new Date().toISOString();

  console.log('✅ Submission approved:', submission.id);

  res.json({
    success: true,
    message: 'Submission approved successfully',
    submission: submission
  });
});

// Reject a submission
app.patch('/api/submissions/:id/reject', (req, res) => {
  const submission = submissions.find(s => s.id === req.params.id);
  
  if (!submission) {
    return res.status(404).json({
      success: false,
      message: 'Submission not found'
    });
  }

  submission.officer_approved = false;
  submission.updated_at = new Date().toISOString();

  console.log('❌ Submission rejected:', submission.id);

  res.json({
    success: true,
    message: 'Submission rejected',
    submission: submission
  });
});

// User management endpoints
app.post('/api/users', (req, res) => {
  const { phone, name, role = 'beneficiary' } = req.body;

  if (!phone || !name) {
    return res.status(400).json({
      success: false,
      message: 'Phone and name are required'
    });
  }

  // Check if user already exists
  const existingUser = users.find(u => u.phone === phone);
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: 'User already exists'
    });
  }

  const newUser = {
    phone,
    name,
    role,
    created_at: new Date().toISOString()
  };

  users.push(newUser);

  res.json({
    success: true,
    message: 'User created successfully',
    user: newUser
  });
});

app.get('/api/users/:phone', (req, res) => {
  const user = users.find(u => u.phone === req.params.phone);
  
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  res.json({
    success: true,
    user
  });
});

// Get updates (for mobile app sync)
app.get('/api/updates', (req, res) => {
  const pendingSubmissions = submissions.filter(s => s.officer_approved === null);

  res.json({
    success: true,
    updates: {
      pending_review: pendingSubmissions.length,
      last_updated: new Date().toISOString(),
      total_submissions: submissions.length
    }
  });
});

// Clear all data (for testing)
app.delete('/api/clear', (req, res) => {
  const previousCount = submissions.length;
  submissions = [];
  
  console.log('🗑️ Cleared all submissions:', previousCount);
  
  res.json({
    success: true,
    message: `Cleared ${previousCount} submissions`,
    cleared_count: previousCount
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                LOAN VERIFICATION BACKEND SERVER             ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('🚀 Server started successfully!');
  console.log(`📍 Port: ${PORT}`);
  console.log(`🌐 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`📱 API Base URL: http://localhost:${PORT}/api`);
  console.log('');
  console.log('📊 Available Endpoints:');
  console.log('   GET  /api/health           - Health check');
  console.log('   POST /api/submissions      - Submit loan verification');
  console.log('   GET  /api/submissions      - Get all submissions');
  console.log('   GET  /api/stats            - Get statistics');
  console.log('   PATCH /api/submissions/:id/approve - Approve submission');
  console.log('   PATCH /api/submissions/:id/reject  - Reject submission');
  console.log('');
  console.log('✅ Ready to receive data from mobile app...');
  console.log('');
});