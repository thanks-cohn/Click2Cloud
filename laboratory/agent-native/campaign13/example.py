def run(sdk):
    """Only inspect the approved fixture in the selected browser."""
    assert sdk.action('assert_site')
