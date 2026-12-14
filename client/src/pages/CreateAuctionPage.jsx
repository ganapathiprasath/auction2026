import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PlusCircle, Save, UploadCloud, Sparkles } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

function toLocalInputValue(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

const CONDITIONS = ['New', 'Like New', 'Good', 'Fair', 'Refurbished'];

export default function CreateAuctionPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, showToast } = useAuth();

  const [categories, setCategories] = useState([]);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTips, setAiTips] = useState([]);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    startingPrice: '',
    minimumIncrement: '500',
    reservePrice: '',
    startDate: toLocalInputValue(new Date()),
    endDate: toLocalInputValue(new Date(Date.now() + 72 * 60 * 60 * 1000)),
    productCondition: 'Good',
    location: user?.location || '',
    shippingInformation: 'Standard insured courier shipping within 2-3 business days or local pickup.',
    termsAndConditions:
      'Standard AuctionHub terms apply. Winning bidder must complete payment within 48 hours.',
    imageUrls: '',
    autoExtend: false,
  });

  useEffect(() => {
    api.get('/categories').then((res) => {
      const cats = res.data.categories || [];
      setCategories(cats);
      if (!isEdit && cats.length > 0) {
        setForm((prev) => ({ ...prev, category: cats[0]._id }));
      }
    });
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/auctions/${id}`)
      .then((res) => {
        const a = res.data.auction;
        setForm({
          title: a.title,
          description: a.description,
          category: a.category?._id || a.category,
          startingPrice: String(a.startingPrice),
          minimumIncrement: String(a.minimumIncrement),
          reservePrice: a.reservePrice ? String(a.reservePrice) : '',
          startDate: toLocalInputValue(a.startDate),
          endDate: toLocalInputValue(a.endDate),
          productCondition: a.productCondition || 'Good',
          location: a.location,
          shippingInformation: a.shippingInformation || '',
          termsAndConditions: a.termsAndConditions || '',
          imageUrls: (a.images || []).join(', '),
          autoExtend: Boolean(a.autoExtend),
        });
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load auction for editing.'));
  }, [id, isEdit]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 5) {
      setError('You can upload a maximum of 5 images.');
      return;
    }
    const invalid = selected.find((f) => f.size > 5 * 1024 * 1024 || !f.type.startsWith('image/'));
    if (invalid) {
      setError('Each image must be a valid JPG, PNG, WebP, or GIF under 5MB.');
      return;
    }
    setError('');
    setFiles(selected);
    setPreviews(selected.map((f) => URL.createObjectURL(f)));
  };

  const handleGenerateWithAI = async () => {
    if (!form.title.trim()) {
      setError('Enter a short product title first so AI can generate your listing.');
      return;
    }
    setError('');
    setAiLoading(true);
    try {
      const selectedCat = categories.find((c) => c._id === form.category);
      const { data } = await api.post('/ai/generate-listing', {
        title: form.title,
        notes: aiNotes,
        condition: form.productCondition,
        categoryName: selectedCat?.name || '',
      });
      const l = data.listing || {};
      const matchedCat = categories.find((c) => c.slug === l.suggestedCategorySlug);
      setForm((prev) => ({
        ...prev,
        title: l.title || prev.title,
        description: l.description || prev.description,
        category: matchedCat ? matchedCat._id : prev.category,
        startingPrice: l.suggestedStartingPrice ? String(l.suggestedStartingPrice) : prev.startingPrice,
        minimumIncrement: l.suggestedMinimumIncrement
          ? String(l.suggestedMinimumIncrement)
          : prev.minimumIncrement,
        shippingInformation: l.shippingInformation || prev.shippingInformation,
      }));
      setAiTips(Array.isArray(l.tips) ? l.tips : []);
      showToast(
        'AI Listing Draft Ready',
        data.aiPowered ? `Generated using ${data.provider.toUpperCase()} AI.` : 'Drafted using smart template.',
        'success'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'AI listing assistant failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    if (Number(form.startingPrice) <= 0) {
      setError('Starting price must be greater than zero.');
      return;
    }
    if (Number(form.minimumIncrement) <= 0) {
      setError('Minimum bid increment must be greater than zero.');
      return;
    }
    if (end <= start) {
      setError('Auction end date and time must be later than the start time.');
      return;
    }
    if (end <= new Date()) {
      setError('Auction end time must be in the future.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('startingPrice', form.startingPrice);
      fd.append('minimumIncrement', form.minimumIncrement);
      if (form.reservePrice !== '') fd.append('reservePrice', form.reservePrice);
      fd.append('startDate', start.toISOString());
      fd.append('endDate', end.toISOString());
      fd.append('productCondition', form.productCondition);
      fd.append('location', form.location);
      fd.append('shippingInformation', form.shippingInformation);
      fd.append('termsAndConditions', form.termsAndConditions);
      if (user?.role === 'admin') {
        fd.append('autoExtend', String(form.autoExtend));
      }

      const urls = form.imageUrls
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (urls.length > 0) {
        fd.append('imageUrls', JSON.stringify(urls));
      }

      for (const file of files) {
        fd.append('images', file);
      }

      if (isEdit) {
        await api.put(`/auctions/${id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Auction Updated', 'Your auction listing changes have been saved.', 'success');
        navigate(`/auctions/${id}`);
      } else {
        const { data } = await api.post('/auctions', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast(
          'Auction Published!',
          data.auction.status === 'active'
            ? 'Your auction is now live in the marketplace.'
            : 'Your auction is scheduled and will go live at the start time.',
          'success'
        );
        navigate(`/auctions/${data.auction._id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save auction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 860 }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">{isEdit ? 'Edit Auction' : 'Create New Auction'}</h1>
          <p className="section-subtitle">
            List your product for competitive bidding using your unified AuctionHub account.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form className="card card-body" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Product Title *</label>
          <input
            name="title"
            className="form-control"
            placeholder="e.g., Dell Inspiron 15 Laptop (16GB RAM, 512GB SSD)"
            value={form.title}
            onChange={handleChange}
            required
          />
        </div>

        <div
          style={{
            background: 'var(--primary-soft)',
            border: '1px solid #bfdbfe',
            borderRadius: 12,
            padding: 14,
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
            <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={16} /> AI Listing Assistant
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleGenerateWithAI}
              disabled={aiLoading}
            >
              <Sparkles size={14} />
              {aiLoading ? 'Generating...' : 'Auto-Fill with AI'}
            </button>
          </div>
          <input
            className="form-control"
            style={{ fontSize: '0.84rem' }}
            placeholder="Optional AI notes (e.g., 1 year old, original box, 90% battery health)..."
            value={aiNotes}
            onChange={(e) => setAiNotes(e.target.value)}
          />
          {aiTips.length > 0 && (
            <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: '0.8rem', color: '#1e40af' }}>
              {aiTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Category *</label>
            <select
              name="category"
              className="form-control"
              value={form.category}
              onChange={handleChange}
              required
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Product Condition *</label>
            <select
              name="productCondition"
              className="form-control"
              value={form.productCondition}
              onChange={handleChange}
              required
            >
              {CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Product Description *</label>
          <textarea
            name="description"
            className="form-control"
            rows={4}
            placeholder="Provide detailed specifications, warranty status, accessories included..."
            value={form.description}
            onChange={handleChange}
            required
          />
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Starting Price (₹) *</label>
            <input
              type="number"
              name="startingPrice"
              className="form-control mono"
              min="1"
              value={form.startingPrice}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Minimum Bid Increment (₹) *</label>
            <input
              type="number"
              name="minimumIncrement"
              className="form-control mono"
              min="1"
              value={form.minimumIncrement}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Reserve Price (₹, Optional)</label>
            <input
              type="number"
              name="reservePrice"
              className="form-control mono"
              min="0"
              placeholder="Leave blank or 0 for no reserve"
              value={form.reservePrice}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Item Location *</label>
            <input
              name="location"
              className="form-control"
              placeholder="e.g., Chennai, Tamil Nadu"
              value={form.location}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Auction Start Date &amp; Time *</label>
            <input
              type="datetime-local"
              name="startDate"
              className="form-control"
              value={form.startDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Auction End Date &amp; Time *</label>
            <input
              type="datetime-local"
              name="endDate"
              className="form-control"
              value={form.endDate}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <UploadCloud size={15} />
              Upload Product Images (Max 5, up to 5MB each)
            </label>
            <input
              type="file"
              className="form-control"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Or Image URLs (comma-separated)</label>
            <input
              name="imageUrls"
              className="form-control"
              placeholder="https://example.com/photo.jpg"
              value={form.imageUrls}
              onChange={handleChange}
            />
          </div>
        </div>

        {previews.length > 0 && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
            {previews.map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`Preview ${i + 1}`}
                style={{ width: 78, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }}
              />
            ))}
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Shipping Information *</label>
          <textarea
            name="shippingInformation"
            className="form-control"
            rows={2}
            placeholder="Courier carrier, shipping fee, dispatch timeline, local pickup..."
            value={form.shippingInformation}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Terms and Conditions</label>
          <textarea
            name="termsAndConditions"
            className="form-control"
            rows={2}
            value={form.termsAndConditions}
            onChange={handleChange}
          />
        </div>

        {user?.role === 'admin' && (
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                name="autoExtend"
                checked={form.autoExtend}
                onChange={handleChange}
              />
              <span className="form-label" style={{ marginBottom: 0 }}>
                Admin Option: Enable 2-minute anti-sniping extension
              </span>
            </label>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {isEdit ? <Save size={17} /> : <PlusCircle size={17} />}
            {submitting ? 'Publishing...' : isEdit ? 'Save Changes' : 'Publish Auction'}
          </button>
        </div>
      </form>
    </div>
  );
}
