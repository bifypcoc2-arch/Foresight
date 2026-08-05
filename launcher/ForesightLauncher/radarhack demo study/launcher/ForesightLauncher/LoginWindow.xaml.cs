using System.Windows;

namespace ForesightLauncher;

public partial class LoginWindow : Window
{
    public string Username { get; private set; } = string.Empty;
    public string Token { get; private set; } = string.Empty;
    public bool LoginSuccessful { get; private set; } = false;

    public LoginWindow()
    {
        InitializeComponent();
        MouseLeftButtonDown += (s, e) => DragMove();
    }

    private void CloseButton_Click(object sender, RoutedEventArgs e)
    {
        LoginSuccessful = false;
        Close();
    }

    private void LoginButton_Click(object sender, RoutedEventArgs e)
    {
        var username = UsernameInput.Text.Trim();
        var token = TokenInput.Text.Trim();

        if (string.IsNullOrEmpty(username))
        {
            ShowError("Please enter a username");
            return;
        }

        if (string.IsNullOrEmpty(token))
        {
            ShowError("Please enter an access token");
            return;
        }

        Username = username;
        Token = token;
        LoginSuccessful = true;
        Close();
    }

    private void ShowError(string message)
    {
        ErrorMessage.Text = message;
        ErrorMessage.Visibility = Visibility.Visible;
    }
}
