// The only place that knows what the Z service actually calls its properties.
// Names below match Z_AI_CORE_PUR_SRV/$metadata (confirmed via /api/probe).
const FIELDS = {
  prNumber: process.env.F_PR_NUMBER || 'RequisitionNumber',
  item: process.env.F_ITEM || 'RequisitionItem',
  description: process.env.F_DESCRIPTION || 'ShortText',
  plant: process.env.F_PLANT || 'Plant',
  quantity: process.env.F_QUANTITY || 'Quantity',
  unit: process.env.F_UNIT || 'Unit',
  purchasingGroup: process.env.F_PURCHASING_GROUP || 'PurchasingGroup',
  requisitionDate: process.env.F_REQUISITION_DATE || 'RequisitionDate',
  documentType: process.env.F_DOCUMENT_TYPE || 'DocumentType',
  createdBy: process.env.F_CREATED_BY || 'CreatedBy',
  requester: process.env.F_REQUESTER || 'Requester',
  material: process.env.F_MATERIAL || 'Material',
  mineOnly: process.env.F_MINE_ONLY || 'MineOnly'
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
