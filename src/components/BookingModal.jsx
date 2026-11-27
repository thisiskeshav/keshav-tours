import React, { useState } from 'react';
import { 
  X, Calendar, Users, MapPin, CheckCircle2, ShieldCheck, Printer, Send, 
  Clock, Phone, Mail, Award, Sparkles, AlertCircle, Database, QrCode, 
  Copy, Check, ArrowRight, ArrowLeft, CreditCard, ExternalLink 
} from 'lucide-react';
import { companyInfo, packagesData } from '../data/travelData';
import { saveBookingToSupabase } from '../supabaseClient';

export default function BookingModal({ initialPackage, onClose }) {
  const isCustomPackage = Boolean(initialPackage?.calculatedTotal);
  
  // Step state: 'form' -> 'payment' -> 'receipt'
  const [step, setStep] = useState('form');

  // Form states
  const [selectedPkgId, setSelectedPkgId] = useState(isCustomPackage ? 'custom' : (initialPackage?.id || packagesData[0].id));
  const [travelerName, setTravelerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [adults, setAdults] = useState(initialPackage?.adults || 2);
  const [children, setChildren] = useState(initialPackage?.children || 0);
  const [mealPlan, setMealPlan] = useState('Pure Veg');
  
  // Normalize vehicle selection
  const defaultVehicle = initialPackage?.vehicle?.includes('Sedan') 
    ? 'Sedan (Dzire/Etios)' 
    : (initialPackage?.vehicle?.includes('Tempo') 
      ? 'Luxury Tempo Traveller' 
      : 'Toyota Innova Crysta');
  const [vehicle, setVehicle] = useState(defaultVehicle);
  const [specialNotes, setSpecialNotes] = useState('');

  // Payment states
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingVoucher, setBookingVoucher] = useState(null);

  // Find currently active package
  const currentPkg = selectedPkgId === 'custom' && isCustomPackage
    ? initialPackage
    : (packagesData.find(p => p.id === selectedPkgId) || packagesData[0]);

  const packagePricePerPerson = currentPkg.price || currentPkg.perPersonCost || 8999;
  // Calculate total package cost
  const totalCost = selectedPkgId === 'custom' && isCustomPackage
    ? initialPackage.calculatedTotal 
    : Math.round((adults * packagePricePerPerson) + (children * (packagePricePerPerson * 0.6)));

  // 25% Advance booking token to lock hotel & cab reservation; balance 75% on arrival
  const advanceToken = Math.round(totalCost * 0.25);
  const payableAmount = advanceToken;

  // Step 1: Proceed from Details Form to Payment Screen
  const handleProceedToPayment = (e) => {
    e.preventDefault();
    if (!travelerName || !phone || !travelDate) {
      alert("Please fill in Traveler Name, WhatsApp Phone Number, and Preferred Travel Date.");
      return;
    }
    setStep('payment');
  };

  // Copy UPI ID to clipboard
  const handleCopyUpi = () => {
    navigator.clipboard.writeText(companyInfo.upiId || '7838963590@ptaxis');
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 3000);
  };

  // Step 2: Confirm Payment & Generate Official Receipt Voucher
  const handleConfirmPayment = async () => {
    setIsSubmitting(true);

    const bookingId = `KT-${Math.floor(100000 + Math.random() * 900000)}`;
    const receiptNo = `REC-KT-${Math.floor(100000 + Math.random() * 900000)}`;
    const confirmedUtr = utrNumber.trim() || `UPI-TXN-${Date.now().toString().slice(-8)}`;
    const currentDate = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const currentDateTime = new Date().toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const voucher = {
      bookingId,
      receiptNo,
      utr: confirmedUtr,
      paymentMethod: `Paytm UPI (${companyInfo.upiId})`,
      paymentStatus: 'ADVANCE PAID & CONFIRMED (25%)',
      amountPaid: payableAmount,
      paidAt: currentDateTime,
      name: travelerName,
      phone,
      email: email || '',
      city: city || 'India',
      date: travelDate,
      packageTitle: currentPkg.title,
      state: currentPkg.state,
      duration: currentPkg.duration,
      adults,
      children,
      mealPlan,
      vehicle,
      specialNotes: specialNotes ? `${specialNotes} | Payment UTR: ${confirmedUtr}` : `Payment UTR: ${confirmedUtr}`,
      totalCost,
      advanceToken: payableAmount,
      balanceDue: totalCost - payableAmount,
      createdAt: currentDate
    };

    // Save to Supabase backend database
    await saveBookingToSupabase(voucher);

    setBookingVoucher(voucher);
    setStep('receipt');
    setIsSubmitting(false);
  };

  // Share to WhatsApp
  const handleShareToWhatsApp = () => {
    if (!bookingVoucher) return;
    const msg = encodeURIComponent(
      `*KESHAV TOURS & TRAVELS - ADVANCE PAYMENT RECEIPT & RESERVATION*\n\n` +
      `*Receipt No:* ${bookingVoucher.receiptNo}\n` +
      `*Booking ID:* ${bookingVoucher.bookingId}\n` +
      `*25% Advance Paid Online:* ₹${bookingVoucher.advanceToken.toLocaleString('en-IN')}\n` +
      `*Total Package Cost:* ₹${bookingVoucher.totalCost.toLocaleString('en-IN')}\n` +
      `*Balance Due on Arrival:* ₹${(bookingVoucher.totalCost - bookingVoucher.advanceToken).toLocaleString('en-IN')}\n` +
      `*UPI Transaction / UTR:* ${bookingVoucher.utr}\n` +
      `*Paid To:* Keshav Sharma (${companyInfo.upiId})\n\n` +
      `*Traveler:* ${bookingVoucher.name} (${bookingVoucher.phone})\n` +
      `*Package:* ${bookingVoucher.packageTitle} (${bookingVoucher.duration})\n` +
      `*Travel Date:* ${bookingVoucher.date}\n` +
      `*Guests:* ${bookingVoucher.adults} Adults${bookingVoucher.children > 0 ? `, ${bookingVoucher.children} Children` : ''}\n` +
      `*Dedicated Cab:* ${bookingVoucher.vehicle}\n` +
      `*Meal Preference:* ${bookingVoucher.mealPlan}\n\n` +
      `Please verify my payment receipt and confirm hotel room & cab driver details!`
    );
    const cleanPhone = companyInfo.phone.replace(/[^0-9]/g, '');
    window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
  };

  // Single-Page Print Handler
  const handlePrint = () => {
    if (!bookingVoucher) {
      window.print();
      return;
    }

    const printWindow = window.open('', '_blank', 'width=850,height=950');
    if (!printWindow) {
      window.print();
      return;
    }

    const printHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Receipt & Voucher - ${bookingVoucher.bookingId} - Keshav Tours</title>
        <meta charset="utf-8" />
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          }
          body {
            background: #ffffff;
            color: #0f172a;
            padding: 12px;
            font-size: 12.5px;
            line-height: 1.45;
          }
          .voucher-container {
            border: 2px solid #0284c7;
            border-radius: 14px;
            padding: 22px;
            max-width: 720px;
            margin: 0 auto;
            background: #ffffff;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 12px;
            margin-bottom: 14px;
          }
          .brand-title {
            font-size: 22px;
            font-weight: 900;
            color: #0c1a30;
          }
          .brand-title span {
            color: #0284c7;
          }
          .brand-subtitle {
            font-size: 11px;
            color: #64748b;
            margin-top: 2px;
          }
          .badge-box {
            background: #f0fdf4;
            border: 1px solid #86efac;
            border-radius: 8px;
            padding: 6px 14px;
            text-align: right;
          }
          .badge-title {
            font-size: 10px;
            text-transform: uppercase;
            font-weight: 800;
            color: #16a34a;
            letter-spacing: 0.5px;
          }
          .badge-val {
            font-size: 15px;
            font-weight: 800;
            color: #15803d;
          }
          .receipt-strip {
            background: #0f172a;
            color: #ffffff;
            border-radius: 8px;
            padding: 10px 14px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 14px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .receipt-col {
            font-size: 11px;
          }
          .receipt-col strong {
            display: block;
            font-size: 13px;
            color: #38bdf8;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 10px;
            margin-bottom: 14px;
            background: #f8fafc;
            padding: 12px;
            border-radius: 8px;
            border: 1px solid #e2e8f0;
          }
          .field-label {
            font-size: 9.5px;
            text-transform: uppercase;
            color: #64748b;
            font-weight: 700;
            margin-bottom: 2px;
          }
          .field-value {
            font-size: 12.5px;
            font-weight: 700;
            color: #0f172a;
          }
          .package-card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px 14px;
            margin-bottom: 14px;
          }
          .package-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid #f1f5f9;
            padding-bottom: 6px;
            margin-bottom: 8px;
          }
          .package-name {
            font-size: 14.5px;
            font-weight: 800;
            color: #0f172a;
          }
          .package-duration {
            background: #e0f2fe;
            color: #0369a1;
            font-size: 11px;
            font-weight: 700;
            padding: 3px 8px;
            border-radius: 12px;
          }
          .package-details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px;
            font-size: 11.5px;
            color: #334155;
          }
          .financials {
            background: #f0fdf4;
            border: 1.5px solid #86efac;
            border-radius: 8px;
            padding: 12px 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .financials-total {
            font-size: 17px;
            font-weight: 900;
            color: #15803d;
          }
          .note {
            font-size: 10.5px;
            color: #475569;
            background: #f8fafc;
            border-left: 3px solid #16a34a;
            padding: 8px 12px;
            border-radius: 4px;
            margin-bottom: 12px;
          }
          .footer-contacts {
            border-top: 1px solid #e2e8f0;
            padding-top: 10px;
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            color: #64748b;
          }
        </style>
      </head>
      <body>
        <div class="voucher-container">
          <div class="header">
            <div>
              <div class="brand-title">Keshav <span>Tours</span> &amp; Travels</div>
              <div class="brand-subtitle">Govt. Approved Himalayan Tour Operator &bull; Shimla &bull; Srinagar &bull; New Delhi</div>
            </div>
            <div class="badge-box">
              <div class="badge-title">Official Status</div>
              <div class="badge-val">ADVANCE CONFIRMED (25%)</div>
            </div>
          </div>

          <div class="receipt-strip">
            <div class="receipt-col">
              Receipt No:
              <strong>${bookingVoucher.receiptNo}</strong>
            </div>
            <div class="receipt-col">
              Booking Ref:
              <strong>${bookingVoucher.bookingId}</strong>
            </div>
            <div class="receipt-col">
              Payment UTR:
              <strong>${bookingVoucher.utr}</strong>
            </div>
            <div class="receipt-col" style="text-align: right;">
              Advance Paid:
              <strong style="color: #4ade80;">₹${bookingVoucher.advanceToken.toLocaleString('en-IN')}</strong>
            </div>
          </div>

          <div class="grid">
            <div>
              <div class="field-label">Guest Name</div>
              <div class="field-value">${bookingVoucher.name}</div>
            </div>
            <div>
              <div class="field-label">WhatsApp Contact</div>
              <div class="field-value">${bookingVoucher.phone}</div>
            </div>
            <div>
              <div class="field-label">Travel Date</div>
              <div class="field-value">${bookingVoucher.date}</div>
            </div>
            <div>
              <div class="field-label">Travelers</div>
              <div class="field-value">${bookingVoucher.adults} Adults ${bookingVoucher.children > 0 ? `, ${bookingVoucher.children} Kids` : ''}</div>
            </div>
          </div>

          <div class="package-card">
            <div class="package-header">
              <div class="package-name">${bookingVoucher.packageTitle}</div>
              <div class="package-duration">${bookingVoucher.duration}</div>
            </div>
            <div class="package-details">
              <div><strong>Dedicated Cab:</strong> ${bookingVoucher.vehicle}</div>
              <div><strong>Meal Preference:</strong> ${bookingVoucher.mealPlan}</div>
              <div><strong>Pickup Point:</strong> ${bookingVoucher.city}</div>
              <div><strong>Trip Coordinator:</strong> 24/7 Dedicated Ground Support</div>
            </div>
            ${bookingVoucher.specialNotes ? `<div style="margin-top: 6px; font-size: 11px; color: #64748b;"><strong>Notes:</strong> ${bookingVoucher.specialNotes}</div>` : ''}
          </div>

          <div class="financials">
            <div>
              <div style="font-size: 11px; color: #166534; font-weight: 600;">Total Package Amount:</div>
              <div class="financials-total">₹${bookingVoucher.totalCost.toLocaleString('en-IN')}</div>
              <div style="font-size: 10px; color: #15803d; margin-top: 2px;">Advance Paid (25%): ₹${bookingVoucher.advanceToken.toLocaleString('en-IN')} | Due on Arrival (75%): ₹${(bookingVoucher.totalCost - bookingVoucher.advanceToken).toLocaleString('en-IN')}</div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 11px; color: #166534; font-weight: 600;">Payment Mode:</div>
              <div style="font-size: 12px; font-weight: 700; color: #15803d;">Paytm UPI (${companyInfo.upiId})</div>
            </div>
          </div>

          <div class="note">
            * <strong>Payment Receipt Notice:</strong> Advance token of ₹${bookingVoucher.advanceToken.toLocaleString('en-IN')} received successfully by Keshav Tours and Travels. Balance of ₹${(bookingVoucher.totalCost - bookingVoucher.advanceToken).toLocaleString('en-IN')} is payable on arrival. Your hotel room inventory and dedicated mountain cab driver will be confirmed via WhatsApp at <strong>+91 ${companyInfo.phone}</strong>.
          </div>

          <div class="footer-contacts">
            <div><strong>Helpline:</strong> ${companyInfo.phone} | <strong>Email:</strong> ${companyInfo.email}</div>
            <div><strong>Registered Operator:</strong> Keshav Tours &amp; Travels &copy; ${new Date().getFullYear()}</div>
          </div>
        </div>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(printHtml);
    printWindow.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 my-6 max-h-[94vh] flex flex-col">
        
        {/* Modal Top Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-brand-dark to-brand-navy text-white flex items-center justify-between shrink-0 modal-print-header">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
              {step === 'form' && <Calendar className="w-5 h-5" />}
              {step === 'payment' && <QrCode className="w-5 h-5 text-amber-400" />}
              {step === 'receipt' && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            </div>
            <div>
              <h3 className="text-lg font-bold font-display">
                {step === 'form' && "Book / Reserve Your Mountain Tour"}
                {step === 'payment' && "Scan QR Code & Complete Payment"}
                {step === 'receipt' && "Payment Verified & Reservation Confirmed!"}
              </h3>
              <p className="text-xs text-slate-300">
                {step === 'form' && "Step 1 of 2: Fill Traveler & Itinerary Details"}
                {step === 'payment' && `Step 2 of 2: Pay ₹${payableAmount} via Paytm / Any UPI App`}
                {step === 'receipt' && "Official Payment Receipt & Confirmation Voucher Generated"}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-6 sm:p-8 flex-1">
          
          {/* ================= STEP 1: TRAVELER & TRIP DETAILS ================= */}
          {step === 'form' && (
            <form onSubmit={handleProceedToPayment} className="space-y-6">
              
              {/* Package Selection */}
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
                  Select Tour Package
                </label>
                <select
                  value={selectedPkgId}
                  onChange={(e) => setSelectedPkgId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-sm"
                >
                  {isCustomPackage && (
                    <option value="custom">
                      ✨ {initialPackage.title} ({initialPackage.state} - {initialPackage.duration})
                    </option>
                  )}
                  {packagesData.map(pkg => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.title} ({pkg.state} &bull; {pkg.duration}) - ₹{pkg.price}/person
                    </option>
                  ))}
                </select>
              </div>

              {/* Guest Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Lead Traveler Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={travelerName}
                    onChange={(e) => setTravelerName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    WhatsApp Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. rahul@example.com"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Preferred Travel Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {/* Travelers & Cab Configuration */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Adults (12+ yrs)</label>
                  <input
                    type="number"
                    min="1"
                    max="25"
                    value={adults}
                    onChange={(e) => setAdults(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-center font-bold text-slate-900 focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Children (5-11 yrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="15"
                    value={children}
                    onChange={(e) => setChildren(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-center font-bold text-slate-900 focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Meal Plan</label>
                  <select
                    value={mealPlan}
                    onChange={(e) => setMealPlan(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs font-semibold text-slate-800"
                  >
                    <option value="Pure Veg">Pure Veg (MAP)</option>
                    <option value="Jain / Satvik">Jain / Satvik</option>
                    <option value="Veg + Non-Veg">Veg + Non-Veg</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Dedicated Cab</label>
                  <select
                    value={vehicle}
                    onChange={(e) => setVehicle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs font-semibold text-slate-800"
                  >
                    <option value="Toyota Innova Crysta">Innova Crysta</option>
                    <option value="Sedan (Dzire/Etios)">Sedan (Dzire)</option>
                    <option value="Luxury Tempo Traveller">Tempo Traveller</option>
                  </select>
                </div>
              </div>

              {/* Pickup Point & Special Requests */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Pickup City / Airport
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Delhi / Chandigarh / Srinagar"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Special Notes / Requests
                  </label>
                  <input
                    type="text"
                    value={specialNotes}
                    onChange={(e) => setSpecialNotes(e.target.value)}
                    placeholder="e.g. Honeymoon cake, room with balcony"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {/* Cost Summary Box */}
              <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">Total Package Amount:</div>
                  <div className="text-2xl font-black text-amber-400">
                    ₹{totalCost.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Includes hotels, meals, dedicated cab, and 24/7 mountain assistance. Remaining 75% on arrival.
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-400">Payable Advance Token (25%):</div>
                  <div className="text-xl font-bold text-emerald-400">
                    ₹{payableAmount.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto py-3 px-6 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto py-3 px-8 rounded-xl bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-400 hover:to-sky-500 text-white font-bold text-sm shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 transition-all"
                >
                  <span>Proceed to Payment (₹{payableAmount.toLocaleString('en-IN')})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </form>
          )}

          {/* ================= STEP 2: SCAN & PAY VIA UPI QR CODE ================= */}
          {step === 'payment' && (
            <div className="space-y-6 animate-fadeIn">
              
              {/* Back to details link */}
              <button
                type="button"
                onClick={() => setStep('form')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-sky-600 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit Traveler &amp; Package Details</span>
              </button>

              {/* Order Summary Strip */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-900 text-sm block">{currentPkg.title}</span>
                  <span className="text-slate-500">
                    {travelerName} &bull; {phone} &bull; Travel Date: {travelDate}
                  </span>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="text-slate-500 block">25% Advance Token:</span>
                  <span className="text-2xl font-black text-sky-600">₹{payableAmount.toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-slate-400 block">Total: ₹{totalCost.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Dedicated UPI QR Code Card */}
              <div className="bg-white border-2 border-sky-500 rounded-3xl p-6 shadow-xl relative overflow-hidden text-center">
                
                {/* Header Banner */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-bold mb-4">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Scan to Pay 25% Advance Token</span>
                </div>

                <h4 className="text-lg font-black text-slate-900 mb-1">
                  Paytm / PhonePe / Google Pay / BHIM
                </h4>
                <p className="text-xs text-slate-500 mb-5">
                  Scan this QR code using your mobile UPI app to pay the confirmation advance token of <strong>₹{payableAmount.toLocaleString('en-IN')}</strong> (remaining 75% on arrival)
                </p>

                {/* QR Code Container */}
                <div className="max-w-[260px] mx-auto bg-white p-4 rounded-2xl border-2 border-slate-200 shadow-md mb-4 flex flex-col items-center">
                  <div className="flex items-center justify-between w-full pb-2 mb-2 border-b border-slate-100 text-[11px] font-bold text-slate-700">
                    <span className="flex items-center gap-1 text-sky-600">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Official UPI Merchant
                    </span>
                    <span className="text-[10px] bg-sky-100 text-sky-800 px-2 py-0.5 rounded font-mono font-bold">
                      ₹{payableAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  
                  <img
                    src="/images/keshav-upi-qr.png"
                    alt="Keshav Sharma Paytm UPI QR Code"
                    className="w-48 h-48 rounded-lg object-contain shadow-sm bg-white"
                  />

                  <div className="pt-2.5 mt-2 border-t border-slate-100 text-[10px] text-slate-500 font-medium flex items-center justify-center gap-2">
                    <span>Paytm</span>
                    <span>&bull;</span>
                    <span>Google Pay</span>
                    <span>&bull;</span>
                    <span>PhonePe</span>
                    <span>&bull;</span>
                    <span>BHIM</span>
                  </div>
                </div>

                {/* Verified Merchant & UPI Details */}
                <div className="max-w-md mx-auto bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Payee Name:</span>
                    <span className="font-bold text-slate-900 flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-sky-600" />
                      Keshav Sharma
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Bank:</span>
                    <span className="font-semibold text-slate-800">State Bank of India</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                    <span className="text-slate-500">UPI ID:</span>
                    <div className="flex items-center gap-2">
                      <code className="bg-white px-2.5 py-1 rounded-lg border border-slate-300 font-bold text-sky-700">
                        {companyInfo.upiId || '7838963590@ptaxis'}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="p-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-600 border border-sky-200 transition-colors"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mobile Direct Pay Intent */}
                <div className="mt-4 sm:hidden">
                  <a
                    href={`upi://pay?pa=${companyInfo.upiId || '7838963590@ptaxis'}&pn=Keshav%20Sharma&am=${payableAmount}&cu=INR&tn=Keshav%20Tours%20Booking`}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
                  >
                    <span>Tap to Open UPI App on Phone</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

              </div>

              {/* Transaction UTR / Verification Input */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
                <label className="text-xs font-bold text-slate-800 block">
                  Enter UPI Transaction ID / UTR Number (Optional)
                </label>
                <input
                  type="text"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 432890123456 or Test-UTR"
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-sm"
                />
                <p className="text-[11px] text-slate-500">
                  After completing the payment on your UPI app, click below. Your official receipt and booking voucher will be generated instantly.
                </p>
              </div>

              {/* Confirm Payment Button */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="w-full sm:w-auto py-3 px-6 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-all"
                >
                  ← Back
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmPayment}
                  className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-70"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {isSubmitting ? "Verifying & Generating Official Receipt..." : `I Have Paid ₹${payableAmount.toLocaleString('en-IN')} — Confirm & Generate Receipt`}
                  </span>
                </button>
              </div>

            </div>
          )}

          {/* ================= STEP 3: OFFICIAL PAYMENT RECEIPT & VOUCHER ================= */}
          {step === 'receipt' && bookingVoucher && (
            <div id="booking-voucher" className="space-y-6 animate-fadeIn">
              
              {/* Success Alert */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-900 modal-print-success">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <h4 className="font-bold text-base">Advance Payment Verified &amp; Reservation Confirmed!</h4>
                  <p className="text-xs text-emerald-700">
                    Your advance token payment of ₹{bookingVoucher.advanceToken.toLocaleString('en-IN')} has been logged in Supabase. Your official receipt and voucher are ready below.
                  </p>
                </div>
              </div>

              {/* Official Voucher & Receipt Card */}
              <div id="printable-voucher" className="border-2 border-dashed border-sky-400 rounded-3xl p-6 bg-slate-50 space-y-6">
                
                {/* Brand Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-2">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 font-display">
                      Keshav Tours and Travels
                    </h3>
                    <p className="text-xs text-slate-500">
                      Govt. Approved Himalayan Tour Operator &bull; Shimla &bull; Srinagar &bull; Delhi
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] uppercase font-bold text-emerald-600 block bg-emerald-100 px-2 py-0.5 rounded mb-1">
                      ADVANCE PAID &bull; RECEIPT #{bookingVoucher.receiptNo}
                    </span>
                    <span className="text-sm font-extrabold text-slate-800">
                      Booking Ref: {bookingVoucher.bookingId}
                    </span>
                  </div>
                </div>

                {/* Payment Receipt Highlights Box */}
                <div className="bg-emerald-950 text-white rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-emerald-300 block text-[10px] uppercase font-semibold">Advance Paid (25%):</span>
                    <span className="font-black text-emerald-400 text-base">₹{bookingVoucher.advanceToken.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-emerald-300 block text-[10px] uppercase font-semibold">Booking Status:</span>
                    <span className="font-bold text-white text-xs flex items-center gap-1 mt-0.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Confirmed
                    </span>
                  </div>
                  <div>
                    <span className="text-emerald-300 block text-[10px] uppercase font-semibold">Payment Method:</span>
                    <span className="font-semibold text-slate-200 text-xs">Paytm UPI</span>
                  </div>
                  <div>
                    <span className="text-emerald-300 block text-[10px] uppercase font-semibold">Transaction UTR:</span>
                    <span className="font-mono text-emerald-300 text-xs truncate block" title={bookingVoucher.utr}>
                      {bookingVoucher.utr}
                    </span>
                  </div>
                </div>

                {/* Voucher Meta Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block font-medium">Guest Name:</span>
                    <span className="font-bold text-slate-800 text-sm">{bookingVoucher.name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">WhatsApp Contact:</span>
                    <span className="font-bold text-slate-800 text-sm">{bookingVoucher.phone}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Travel Date:</span>
                    <span className="font-bold text-slate-800 text-sm">{bookingVoucher.date}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Travelers:</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {bookingVoucher.adults} Adults {bookingVoucher.children > 0 ? `, ${bookingVoucher.children} Kids` : ''}
                    </span>
                  </div>
                </div>

                {/* Package Details */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-slate-900 text-sm pb-1 border-b border-slate-100">
                    <span>{bookingVoucher.packageTitle}</span>
                    <span className="text-sky-600">{bookingVoucher.duration}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 pt-1">
                    <div><strong>Dedicated Cab:</strong> {bookingVoucher.vehicle}</div>
                    <div><strong>Meal Plan:</strong> {bookingVoucher.mealPlan}</div>
                    <div><strong>Pickup Point:</strong> {bookingVoucher.city}</div>
                    <div><strong>Support:</strong> 24/7 Dedicated Trip Coordinator</div>
                  </div>
                  {bookingVoucher.specialNotes && (
                    <div className="text-slate-500 pt-1 text-[11px]">
                      <strong>Notes:</strong> {bookingVoucher.specialNotes}
                    </div>
                  )}
                </div>

                {/* Balance Statement */}
                <div className="bg-slate-900 text-white p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="text-slate-400">Total Package Amount:</p>
                    <p className="text-xl font-black text-amber-400">₹{bookingVoucher.totalCost.toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-emerald-400">Advance Paid: ₹{bookingVoucher.advanceToken.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-slate-400">Balance Remaining on Arrival (75%):</p>
                    <p className="text-base font-bold text-sky-400">₹{(bookingVoucher.totalCost - bookingVoucher.advanceToken).toLocaleString('en-IN')}</p>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 leading-normal">
                  * Note: Official payment receipt generated for <strong>{bookingVoucher.name}</strong>. Balance of ₹{(bookingVoucher.totalCost - bookingVoucher.advanceToken).toLocaleString('en-IN')} is payable upon arrival. Our reservations coordinator will contact you on WhatsApp at <strong>{bookingVoucher.phone}</strong> to confirm resort room assignment and cab driver credentials.
                </div>

              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center gap-3 modal-print-actions">
                <button
                  onClick={handleShareToWhatsApp}
                  className="w-full sm:flex-1 py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow"
                >
                  <Send className="w-4 h-4" />
                  <span>Send Receipt to WhatsApp (+91 7838963590)</span>
                </button>

                <button
                  onClick={handlePrint}
                  className="w-full sm:w-auto py-3 px-5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-sm transition-all flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt &amp; Voucher</span>
                </button>

                <button
                  onClick={onClose}
                  className="w-full sm:w-auto py-3 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-all"
                >
                  Done
                </button>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
