package com.harrispartypack.pad

import android.content.Context
import java.util.UUID

/**
 * Who the player is, kept on their own phone and shown to whichever big screen they join.
 * The id is made once and never changes: it's what games know a player by. Android's
 * backup keeps this file (res/xml/backup*.xml), so it survives a reinstall or a new phone.
 */
class Profile(context: Context) {
    private val kept = context.getSharedPreferences("profile", Context.MODE_PRIVATE)
    // this phone's own notes, not backed up
    private val here = context.getSharedPreferences("phone", Context.MODE_PRIVATE)

    val id: String = kept.getString("id", null)
        ?: UUID.randomUUID().toString().replace("-", "").take(20).also { kept.edit().putString("id", it).commit() }

    var name: String
        get() = kept.getString("name", "") ?: ""
        set(value) {
            val n = value.replace(Regex("\\s+"), " ").trim().take(16)
            if (n.isNotEmpty()) kept.edit().putString("name", n).apply()
        }

    /** The last party pack this phone played on, "ip:port". */
    var lastPack: String?
        get() = here.getString("lastPack", null)
        set(value) = here.edit().putString("lastPack", value).apply()
}
