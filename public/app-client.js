(function () {
  'use strict';

  var MAX_SIZE_MB = 8;
  var MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
  var ALLOWED_TYPES = ['image/jpeg', 'image/png'];

  var form = document.getElementById('verify-form');
  if (!form) return;

  var idInput = document.getElementById('idImage');
  var selfieInput = document.getElementById('selfie');
  var idPreview = document.getElementById('idImage-preview');
  var selfiePreview = document.getElementById('selfie-preview');
  var idError = document.getElementById('idImage-error');
  var selfieError = document.getElementById('selfie-error');
  var submitBtn = document.getElementById('submit-btn');
  var loadingOverlay = document.getElementById('loading-overlay');

  function clearErrors() {
    idError.textContent = '';
    selfieError.textContent = '';
  }

  function validateFile(input) {
    var file = input.files && input.files[0];
    if (!file) return 'This field is required.';
    if (!ALLOWED_TYPES.includes(file.type)) return 'Please choose a JPEG or PNG image.';
    if (file.size > MAX_SIZE_BYTES) return 'File must be under ' + MAX_SIZE_MB + 'MB.';
    return '';
  }

  function bindPreview(input, img) {
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) {
        img.hidden = true;
        img.removeAttribute('src');
        return;
      }
      img.src = URL.createObjectURL(file);
      img.hidden = false;
    });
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

  bindPreview(idInput, idPreview);
  bindPreview(selfieInput, selfiePreview);

  form.addEventListener('submit', function (e) {
    clearErrors();
    var err1 = validateFile(idInput);
    var err2 = validateFile(selfieInput);
    if (err1) idError.textContent = err1;
    if (err2) selfieError.textContent = err2;
    if (err1 || err2) {
      e.preventDefault();
      return;
    }
    setLoading(true);
  });
})();
