const mongoose = require('mongoose');

const clickSchema = new mongoose.Schema({
  urlId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Url',
    required: true,
    index: true,
  },
  clickedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
  deviceType: {
    type: String,
    enum: ['mobile', 'desktop', 'tablet'],
  },
  browser: {
    type: String,
    default: '',
  },
  os: {
    type: String,
    default: '',
  },
  referrer: {
    type: String,
    default: '',
  },
});

module.exports = mongoose.model('Click', clickSchema);
