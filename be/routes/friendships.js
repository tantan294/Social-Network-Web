const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth');
const { sendRequest, respondRequest, listFriends, listPendingRequests, unfriend } = require('../controllers/friendshipController');

// Test route (không cần auth)
router.get('/test', (req, res) => {
  res.json({ message: 'Friendships API is working', timestamp: new Date() });
});

router.post('/send', auth, sendRequest);
router.post('/respond', auth, respondRequest);
router.post('/unfriend', auth, unfriend);
router.get('/list', auth, listFriends);
router.get('/pending', auth, listPendingRequests);

module.exports = router;
