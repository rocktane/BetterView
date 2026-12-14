# dmgbuild settings for the BetterView installer window, used by scripts/make-dmg.sh.
# Positions are icon centres in Finder points, origin at the top left; they must
# match the drop zones drawn in background.svg.
import os.path

app = defines["app"]
app_name = os.path.basename(app)

format = "UDZO"
filesystem = "HFS+"
files = [app]
symlinks = {"Applications": "/Applications"}
icon_locations = {app_name: (180, 200), "Applications": (480, 200)}

background = defines["background"]
window_rect = ((200, 120), (660, 420))
show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False
default_view = "icon-view"
show_icon_preview = False
include_icon_view_settings = True
icon_size = 128
text_size = 13
arrange_by = None
label_pos = "bottom"
