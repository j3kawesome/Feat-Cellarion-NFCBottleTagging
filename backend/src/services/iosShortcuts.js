/**
 * iOS Shortcut (.shortcut plist) generator.
 *
 * A .shortcut file is a binary plist containing a WFWorkflow object.
 * We generate the XML plist form; Shortcuts.app accepts it on import.
 *
 * The `plist` package serialises our plain-JS structure to XML plist.
 *
 * generateWriteNfcShortcut(callbackHost)
 *   → string (XML plist)
 *
 * Shortcut workflow (runs when the user taps "Link via Shortcut" on iOS):
 *   Step 1: Accept a URL as text input (the bottle's /nfc/bottle/<id> URL).
 *   Step 2: Extract the last path segment (bottleId) for the callback URL.
 *   Step 3: Write the input URL to the tapped NFC tag.
 *   Step 4: Open <callbackHost>/nfc/written/<bottleId> in Safari so the
 *           web app can confirm the rfidTag save.
 */
const plist = require('plist');

// UUIDs for action references — fixed so the shortcut is reproducible
// and two installs on the same phone don't conflict.
const UUID = {
  getText:    'A1B2C3D4-0001-0001-0001-000000000001',
  urlParts:   'A1B2C3D4-0002-0002-0002-000000000002',
  writeNfc:   'A1B2C3D4-0003-0003-0003-000000000003',
  buildUrl:   'A1B2C3D4-0004-0004-0004-000000000004',
  openUrl:    'A1B2C3D4-0005-0005-0005-000000000005',
};

function wfVar(outputName) {
  return {
    Value: { Type: 'ActionOutput', OutputName: outputName, OutputUUID: UUID[outputName] || '' },
    WFSerializationType: 'WFTextTokenAttachment',
  };
}

function wfText(str) {
  return { Value: { string: str, attachmentsByRange: {} }, WFSerializationType: 'WFTextTokenString' };
}

/**
 * Build the action list for the write-NFC shortcut.
 * callbackHost: e.g. "https://cellarion.app" (no trailing slash)
 */
function buildActions(callbackHost) {
  return [
    // Step 1 — receive input URL as text
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.gettext',
      WFWorkflowActionParameters: {
        UUID: UUID.getText,
        WFTextActionText: wfText(''),  // populated from shortcut input at runtime
        CustomOutputName: 'NFC URL',
      },
    },

    // Step 2 — extract last path segment (the bottleId)
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.text.split',
      WFWorkflowActionParameters: {
        UUID: UUID.urlParts,
        text: { Value: { attachmentsByRange: { '{0, 1}': wfVar('getText') }, string: '￼' }, WFSerializationType: 'WFTextTokenString' },
        WFTextSeparator: 'Custom',
        WFTextCustomSeparator: wfText('/'),
        CustomOutputName: 'URL Parts',
      },
    },

    // Step 3 — write the NFC URL to the tapped tag
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.writenfc',
      WFWorkflowActionParameters: {
        UUID: UUID.writeNfc,
        WFNFCPayloadType: 'URL',
        WFNFCPayload: { Value: { attachmentsByRange: { '{0, 1}': wfVar('getText') }, string: '￼' }, WFSerializationType: 'WFTextTokenString' },
      },
    },

    // Step 4 — open callback URL so the web app confirms the save
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.openurl',
      WFWorkflowActionParameters: {
        UUID: UUID.openUrl,
        WFURLActionURL: {
          Value: {
            string: `${callbackHost}/nfc/written/￼`,
            attachmentsByRange: {
              // Inject the last element of URL Parts (the bottleId) at the token position
              [`{${callbackHost.length + '/nfc/written/'.length}, 1}`]: {
                Value: {
                  Type: 'ActionOutput',
                  OutputName: 'URL Parts',
                  OutputUUID: UUID.urlParts,
                  // Get last item of the array
                  Aggrandizements: [{
                    Type: 'WFCoercionVariableAggrandizement',
                    CoercionItemClass: 'WFStringContentItem',
                  }, {
                    Type: 'WFPropertyVariableAggrandizement',
                    PropertyName: 'Last Item',
                  }],
                },
                WFSerializationType: 'WFTextTokenAttachment',
              },
            },
          },
          WFSerializationType: 'WFTextTokenString',
        },
      },
    },
  ];
}

/**
 * Generate a Cellarion "Link NFC Tag" shortcut plist.
 * @param {string} callbackHost  e.g. "https://cellarion.app"
 * @returns {string}  XML plist content (UTF-8)
 */
function generateWriteNfcShortcut(callbackHost) {
  const workflow = {
    WFWorkflowClientVersion: '1200.3',
    WFWorkflowMinimumClientVersion: 900,
    WFWorkflowName: 'Cellarion Link NFC Tag',
    WFWorkflowIcon: {
      WFWorkflowIconStartColor: 2003199488,  // dark burgundy
      WFWorkflowIconGlyphNumber: 59581,       // tag glyph
    },
    WFWorkflowInputContentItemClasses: ['WFURLContentItem', 'WFStringContentItem'],
    WFWorkflowTypes: [],
    WFWorkflowActions: buildActions(callbackHost),
  };
  return plist.build(workflow);
}

module.exports = { generateWriteNfcShortcut };
