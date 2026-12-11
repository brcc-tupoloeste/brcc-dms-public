/* ============================================================
   BRCC-DMS V3 — PUBLIC PORTAL API CONNECTOR
   OWNER VERIFICATION ENABLED
   ROLLBACK: NO ANDROID SUBMISSION PROOF

   Preserves existing public portal API services.
============================================================ */

const BRCC_API_URL =
  'https://script.google.com/macros/s/AKfycbzCGq7RqItFizrjt6EosUzTnGO9-FhxDgWrrwG-qfXu1YcPwGy8SydZvrGhkow64r3C7Q/exec';

/* ============================================================
   GENERIC BRCC API REQUEST
============================================================ */

async function brccRequest(service, data = {}) {
  if (!BRCC_API_URL) throw new Error('BRCC API URL is not configured.');
  const serviceName = String(service || '').trim();
  const payload = {service: serviceName, data: data || {}};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);
  const unknown = 'The operation could not be confirmed. Check the current request status before retrying.';
  try {
    let response, result;
    try {
      response = await fetch(BRCC_API_URL, {
        method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
        body: JSON.stringify(payload), redirect: 'follow', signal: controller.signal
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      result = await response.json();
    } catch (_) { throw new Error(unknown); }
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error(unknown);
    // Keep the legacy outer response shape. Reject explicit nested failure as well.
    // Never echo arbitrary backend error strings or sensitive payloads to the UI.
    const allowed = new Set([
      'Your admin session has expired. Please login again.', 'Invalid mobile admin session.',
      'Invalid Admin PIN.', 'Too many login attempts. Please try again later.',
      'Registry verification failed.', 'Registry verification failed. Check the registry number and owner name.',
      'Dogs below 3 months must use Puppy Report.', 'Reason for rejection is required.',
      'Request ID is required.', 'Request source is required.'
    ]);
    if (result.success !== true || (result.result && result.result.success === false)) {
      const message = (result.result && result.result.success === false ? result.result.message : result.message);
      throw new Error(allowed.has(message) ? message : unknown);
    }
    if (result.service && result.service !== serviceName) throw new Error(unknown);
    if (!result.result || typeof result.result !== 'object' || Array.isArray(result.result)) throw new Error(unknown);
    // A public submission is confirmed only when it includes its stored reference and pending status.
    const submissionPrefixes = {registration: 'DRR', registry_update: 'RUQ', puppy_report: 'PRQ'};
    if (Object.prototype.hasOwnProperty.call(submissionPrefixes, serviceName)) {
      const saved = result.result;
      const reference = String(saved.requestNumber || '').trim();
      const prefix = submissionPrefixes[serviceName];
      if (saved.success !== true || String(saved.status || '').toUpperCase() !== 'PENDING' ||
          !new RegExp('^' + prefix + '-[0-9]{4}-[0-9]+$').test(reference)) throw new Error(unknown);
    }
    return result;
  } finally { clearTimeout(timeout); }
}

/* ============================================================
   GENERIC SUBMIT
============================================================ */

async function brccSubmit(service, data) {
  return brccRequest(service, data);
}

/* ============================================================
   OWNER LOOKUP / VERIFICATION
============================================================ */

async function brccLookupOwner(data) {
  return brccRequest('owner_lookup', data || {});
}

/* ============================================================
   VERIFY MOTHER DOG
============================================================ */

async function brccVerifyMotherDog(registryNumber) {
  if (!registryNumber || !String(registryNumber).trim()) {
    throw new Error('Mother Dog Registry Number is required.');
  }

  return brccRequest('verify_mother_dog', {
    registryNumber: String(registryNumber).trim()
  });
}

/* ============================================================
   VERIFY DOG QR CODE
============================================================ */

async function brccVerifyDogQR(token) {
  if (!token || !String(token).trim()) {
    throw new Error('Verification token is required.');
  }

  return brccRequest('verify_dog_qr', {
    token: String(token).trim()
  });
}

/* ============================================================
   MOBILE APPROVAL API
============================================================ */

async function brccMobileApproval(action, data = {}) {
  return brccRequest(
    'mobile_approval',
    Object.assign({}, data, {
      action: String(action || '').trim().toLowerCase()
    })
  );
}
