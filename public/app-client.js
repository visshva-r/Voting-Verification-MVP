(function () {
  'use strict';

  var MAX_SIZE_MB = 10;
  var MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
  var ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

  var form = document.getElementById('verify-form');
  if (!form) return;

  var idInput = document.getElementById('idImage');
  var selfieInput = document.getElementById('selfie');
  var idError = document.getElementById('idImage-error');
  var selfieError = document.getElementById('selfie-error');
  var submitBtn = document.getElementById('submit-btn');
  var loadingOverlay = document.getElementById('loading-overlay');

  function clearErrors() {
    idError.textContent = '';
    selfieError.textContent = '';
  }

  function validateFile(input, errorEl) {
    var file = input.files && input.files[0];
    if (!file) {
      return 'This field is required.';
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Please choose an image (JPEG, PNG, GIF, or WebP).';
    }
    if (file.size > MAX_SIZE_BYTES) {
      return 'File must be under ' + MAX_SIZE_MB + 'MB.';
    }
    return '';
  }

  function setLoading(show) {
    if (show) {
      loadingOverlay.removeAttribute('hidden');
      loadingOverlay.setAttribute('aria-busy', 'true');
      if (submitBtn) submitBtn.disabled = true;
    } else {
      loadingOverlay.setAttribute('hidden', '');
      loadingOverlay.setAttribute('aria-busy', 'false');
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  form.addEventListener('submit', function (e) {
    clearErrors();
    var err1 = validateFile(idInput, idError);
    var err2 = validateFile(selfieInput, selfieError);
    if (err1) idError.textContent = err1;
    if (err2) selfieError.textContent = err2;
    if (err1 || err2) {
      e.preventDefault();
      return;
    }
    setLoading(true);
  });
})();
