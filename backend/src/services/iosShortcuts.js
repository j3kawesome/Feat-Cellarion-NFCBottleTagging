/**
 * iOS Shortcut (.shortcut plist) generator.
 *
 * Generates an XML plist that the Shortcuts app will accept on import.
 * Uses only two well-known action identifiers to avoid "action not found" errors:
 *
 *   is.workflow.actions.writenfc  — Write NFC Tag (iOS 13+)
 *   is.workflow.actions.openurl   — Open URLs (all versions)
 *
 * Shortcut workflow:
 *   Step 1: Write the input URL to the tapped NFC tag.
 *   Step 2: Open <input>?linked=1 in Safari so the web app saves rfidTag.
 *
 * The ?linked=1 flag is detected by NfcBottleRedirect, which saves the
 * rfidTag on the bottle before navigating to the bottle detail page.
 * No text manipulation / splitting actions needed — the bottleId is already
 * embedded in the input URL and the web app parses it from the route param.
 *
 * U+FFFC (￼) is the iOS Shortcuts placeholder character for a variable
 * token within a WFTextTokenString. The corresponding entry in
 * attachmentsByRange at position {0,1} tells Shortcuts to substitute the
 * Shortcut Input (ExtensionInput) at that position.
 */
const plist = require('plist');

const PLACEHOLDER = '￼'; // Object Replacement Character — Shortcuts token marker

function buildActions() {
  return [
    // Step 1 — write the input URL to the NFC tag
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.writenfc',
      WFWorkflowActionParameters: {
        WFNFCPayloadType: 'URL',
        // Reference the Shortcut's input directly via ExtensionInput
        WFNFCPayload: {
          Value: { Type: 'ExtensionInput' },
          WFSerializationType: 'WFTextTokenAttachment',
        },
      },
    },

    // Step 2 — open <input>?linked=1 so the web app confirms the rfidTag save
    // The URL is a text token: position 0 is the Shortcut Input, then literal "?linked=1"
    {
      WFWorkflowActionIdentifier: 'is.workflow.actions.openurl',
      WFWorkflowActionParameters: {
        WFURLActionURL: {
          Value: {
            string: `${PLACEHOLDER}?linked=1`,
            attachmentsByRange: {
              '{0, 1}': {
                Type: 'ExtensionInput',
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
 * @returns {string} XML plist content (UTF-8)
 */
function generateWriteNfcShortcut() {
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
    WFWorkflowActions: buildActions(),
  };
  return plist.build(workflow);
}

module.exports = { generateWriteNfcShortcut };
