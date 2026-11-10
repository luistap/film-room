import Testing
@testable import FilmRoomKit

@Test func payloadSchemaVersionIsSet() {
    #expect(FilmRoomKit.payloadSchemaVersion == 1)
}
