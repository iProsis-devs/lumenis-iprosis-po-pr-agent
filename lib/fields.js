// The only place that knows what the Z service actually calls its properties.
//
// Z_AI_CORE_PUR_SRV is a custom service, so these names are GUESSES until
// someone runs `npm run probe` against the real system. The probe prints the
// EntityType properties; correct this file and nothing else needs to change.
const FIELDS = {
  prNumber: process.env.F_PR_NUMBER || 'PurchaseRequisition',
  item: process.env.F_ITEM || 'PurchaseRequisitionItem',
  description: process.env.F_DESCRIPTION || 'PurchaseRequisitionItemText',
  plant: process.env.F_PLANT || 'Plant',
  quantity: process.env.F_QUANTITY || 'RequestedQuantity',
  unit: process.env.F_UNIT || 'BaseUnit',
  purchasingGroup: process.env.F_PURCHASING_GROUP || 'PurchasingGroup',
  requisitionDate: process.env.F_REQUISITION_DATE || 'PurchaseRequisitionDate'
};

// Guessing wrong on prNumber breaks the by-number lookup with a 400 from the
// gateway, which is opaque. Name the likely cause in the error instead.
function describeFieldGuess(name) {
  return (
    `The query used '${FIELDS[name]}' as the ${name} property. ` +
    'If that is not what Z_AI_CORE_PUR_SRV calls it, run `npm run probe` ' +
    'and correct lib/fields.js.'
  );
}

module.exports = { FIELDS, describeFieldGuess };
